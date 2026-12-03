import mongoose from 'mongoose';
import Room from './models/Room.js';
import { verifyToken } from './middleware/auth.js';
import { getDoc, setDoc, clearDoc, addPresence, removePresence, getPresence } from './redis.js';

const COLORS = ['#F2B84B', '#6FD1C2', '#E58AA6', '#8FA8F5', '#B5E27A', '#F29B6B'];
const SNAPSHOT_DELAY_MS = 5000;
const MAX_SNAPSHOTS = 20;

const snapshotTimers = new Map();

async function saveSnapshot(roomId, savedBy = 'auto') {
  const doc = await getDoc(roomId);
  if (!doc) return;
  const room = await Room.findById(roomId);
  if (!room) return;
  room.content = doc.content;
  room.snapshots.push({ content: doc.content, savedBy });
  if (room.snapshots.length > MAX_SNAPSHOTS) room.snapshots.splice(0, room.snapshots.length - MAX_SNAPSHOTS);
  await room.save();
}

function scheduleSnapshot(roomId) {
  clearTimeout(snapshotTimers.get(roomId));
  snapshotTimers.set(
    roomId,
    setTimeout(() => {
      snapshotTimers.delete(roomId);
      saveSnapshot(roomId).catch((e) => console.error('Snapshot failed:', e.message));
    }, SNAPSHOT_DELAY_MS)
  );
}

export function registerSocket(io) {
  // JWT check on every socket connection
  io.use((socket, next) => {
    try {
      socket.data.user = verifyToken(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    let currentRoom = null;

    const broadcastPresence = async (roomId) => {
      io.to(roomId).emit('presence:update', await getPresence(roomId));
    };

    const leave = async () => {
      if (!currentRoom) return;
      const roomId = currentRoom;
      currentRoom = null;
      socket.leave(roomId);
      await removePresence(roomId, socket.id);
      socket.to(roomId).emit('cursor:remove', socket.id);
      await broadcastPresence(roomId);

      // Last person left: flush a snapshot and free Redis state
      if ((await getPresence(roomId)).length === 0) {
        clearTimeout(snapshotTimers.get(roomId));
        snapshotTimers.delete(roomId);
        await saveSnapshot(roomId).catch(() => {});
        await clearDoc(roomId);
      }
    };

    socket.on('room:join', async ({ roomId }, ack) => {
      try {
        if (!mongoose.isValidObjectId(roomId)) return ack?.({ error: 'Room not found' });
        const room = await Room.findById(roomId);
        if (!room) return ack?.({ error: 'Room not found' });

        await leave();
        currentRoom = roomId;
        socket.join(roomId);

        let doc = await getDoc(roomId);
        if (!doc) {
          doc = { content: room.content, version: 0 };
          await setDoc(roomId, doc);
        }

        const color = COLORS[Math.floor(Math.random() * COLORS.length)];
        socket.data.color = color;
        await addPresence(roomId, socket.id, { userId: user.id, name: user.name, color });
        await broadcastPresence(roomId);

        ack?.({ ok: true, content: doc.content, version: doc.version, language: room.language, color, socketId: socket.id });
      } catch (e) {
        console.error(e);
        ack?.({ error: 'Could not join room' });
      }
    });

    // Last-write-wins sync of the document (see README for the Yjs upgrade path)
    socket.on('doc:change', async ({ content }) => {
      if (!currentRoom || typeof content !== 'string' || content.length > 500_000) return;
      const prev = (await getDoc(currentRoom)) || { version: 0 };
      const doc = { content, version: prev.version + 1 };
      await setDoc(currentRoom, doc);
      socket.to(currentRoom).emit('doc:update', { content, version: doc.version });
      scheduleSnapshot(currentRoom);
    });

    socket.on('cursor:move', ({ position, selection }) => {
      if (!currentRoom) return;
      socket.volatile.to(currentRoom).emit('cursor:update', { socketId: socket.id, name: user.name, color: socket.data.color, position, selection });
    });

    socket.on('snapshot:save', async (_payload, ack) => {
      if (!currentRoom) return;
      await saveSnapshot(currentRoom, user.name).catch(() => {});
      ack?.({ ok: true });
    });

    socket.on('disconnect', leave);
  });
}
