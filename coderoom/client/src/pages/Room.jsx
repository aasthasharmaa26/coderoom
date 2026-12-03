import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { io } from 'socket.io-client';
import { API, api } from '../api.js';

// One <style> per collaborator so each cursor and selection gets their colour and name
function ensureCursorStyle(socketId, color, name) {
  const id = `rc-style-${socketId}`;
  document.getElementById(id)?.remove();
  const el = document.createElement('style');
  el.id = id;
  el.textContent = `
    .rc-${socketId} { position: relative; }
    .rc-${socketId}::before { content: '\\200B'; border-left: 2px solid ${color}; margin-left: -1px; }
    .rc-${socketId}::after { content: ${JSON.stringify(name)}; position: absolute; top: -1.2em; left: -1px; padding: 0 4px;
      font: 500 10px "IBM Plex Sans", sans-serif; background: ${color}; color: #0F1B24; border-radius: 2px; white-space: nowrap; z-index: 5; }
    .rs-${socketId} { background: ${color}33; }
  `;
  document.head.appendChild(el);
}

export default function Room({ session }) {
  const { id } = useParams();
  const { token } = session;

  const [room, setRoom] = useState(null);
  const [initial, setInitial] = useState(null); // document text when we joined
  const [language, setLanguage] = useState('javascript');
  const [users, setUsers] = useState([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [snapshots, setSnapshots] = useState([]);
  const [saving, setSaving] = useState(false);

  const socketRef = useRef(null);
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const applyingRemote = useRef(false);
  const sendTimer = useRef(null);
  const cursors = useRef(new Map()); // socketId -> decoration collection

  const loadSnapshots = () =>
    api(`/api/rooms/${id}/snapshots`, { token }).then((d) => setSnapshots(d.snapshots)).catch(() => {});

  // Replace the editor text with a remote version without echoing it back to the server
  const applyRemote = (content) => {
    const editor = editorRef.current;
    if (!editor) return;
    const model = editor.getModel();
    if (model.getValue() === content) return;
    const selection = editor.getSelection();
    applyingRemote.current = true;
    editor.executeEdits('remote', [{ range: model.getFullModelRange(), text: content }]);
    if (selection) editor.setSelection(selection);
    applyingRemote.current = false;
  };

  const drawCursor = ({ socketId, name, color, position, selection }) => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    ensureCursorStyle(socketId, color, name);
    if (!cursors.current.has(socketId)) cursors.current.set(socketId, editor.createDecorationsCollection([]));
    const decorations = [
      {
        range: new monaco.Range(position.line, position.col, position.line, position.col),
        options: { beforeContentClassName: `rc-${socketId}`, stickiness: 1 },
      },
    ];
    if (selection && (selection.sl !== selection.el || selection.sc !== selection.ec)) {
      decorations.push({
        range: new monaco.Range(selection.sl, selection.sc, selection.el, selection.ec),
        options: { className: `rs-${socketId}` },
      });
    }
    cursors.current.get(socketId).set(decorations);
  };

  const removeCursor = (socketId) => {
    cursors.current.get(socketId)?.clear();
    cursors.current.delete(socketId);
    document.getElementById(`rc-style-${socketId}`)?.remove();
  };

  useEffect(() => {
    api(`/api/rooms/${id}`, { token }).then((d) => setRoom(d.room)).catch((e) => setError(e.message));
    loadSnapshots();
  }, [id]);

  useEffect(() => {
    const socket = io(API, { auth: { token } });
    socketRef.current = socket;

    // Runs on first connect and on every reconnect, so a dropped connection resyncs itself
    socket.on('connect', () => {
      socket.emit('room:join', { roomId: id }, (res) => {
        if (res?.error) return setError(res.error);
        setLanguage(res.language);
        setConnected(true);
        setInitial((prev) => (prev === null ? res.content : prev));
        applyRemote(res.content);
      });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', (e) => setError(e.message === 'Unauthorized' ? 'Session expired, please log in again' : 'Cannot reach the server'));
    socket.on('doc:update', ({ content }) => applyRemote(content));
    socket.on('presence:update', setUsers);
    socket.on('cursor:update', drawCursor);
    socket.on('cursor:remove', removeCursor);

    return () => {
      clearTimeout(sendTimer.current);
      cursors.current.forEach((_, sid) => removeCursor(sid));
      socket.disconnect();
    };
  }, [id, token]);

  const onMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editor.onDidChangeCursorSelection((e) => {
      const s = e.selection;
      socketRef.current?.emit('cursor:move', {
        position: { line: s.positionLineNumber, col: s.positionColumn },
        selection: { sl: s.startLineNumber, sc: s.startColumn, el: s.endLineNumber, ec: s.endColumn },
      });
    });
  };

  const onChange = (value) => {
    if (applyingRemote.current) return;
    clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(() => socketRef.current?.emit('doc:change', { content: value }), 120);
  };

  const saveSnapshot = () => {
    setSaving(true);
    socketRef.current.emit('snapshot:save', {}, () => {
      loadSnapshots().finally(() => setSaving(false));
    });
  };

  const restore = (content) => editorRef.current?.setValue(content); // goes out through onChange

  const copyLink = () => navigator.clipboard.writeText(window.location.href);

  if (error) {
    return (
      <main className="h-full flex flex-col items-center justify-center gap-3">
        <p role="alert">{error}</p>
        <Link to="/" className="text-accent hover:underline">Back to your rooms</Link>
      </main>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <header className="flex items-center justify-between gap-4 px-4 py-2 border-b border-line bg-panel">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="text-mute hover:text-text text-sm">Rooms</Link>
          <h1 className="font-medium truncate">{room?.name || 'Loading…'}</h1>
          <span className="font-mono text-xs text-mute">{language}</span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className={connected ? 'text-[#6FD1C2]' : 'text-[#F29B6B]'}>{connected ? 'Live' : 'Reconnecting…'}</span>
          <button onClick={copyLink} className="text-mute hover:text-text">Copy invite link</button>
          <button onClick={saveSnapshot} disabled={!connected || saving} className="rounded bg-accent text-ink px-3 py-1 font-medium hover:bg-[#f5c868] disabled:opacity-60">
            {saving ? 'Saving…' : 'Save snapshot'}
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        <div className="flex-1 min-w-0">
          {initial !== null && (
            <Editor
              theme="vs-dark"
              language={language}
              defaultValue={initial}
              onMount={onMount}
              onChange={onChange}
              options={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 14, minimap: { enabled: false }, scrollBeyondLastLine: false, padding: { top: 12 } }}
            />
          )}
        </div>

        <aside className="hidden md:flex w-64 flex-col border-l border-line bg-panel overflow-y-auto">
          <section className="p-4">
            <h2 className="text-sm text-mute mb-2">In this room ({users.length})</h2>
            <ul className="space-y-2">
              {users.map((u) => (
                <li key={u.socketId} className="flex items-center gap-2 text-sm">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: u.color }} />
                  {u.name}
                  {u.userId === session.user.id && <span className="text-mute">(you)</span>}
                </li>
              ))}
            </ul>
          </section>

          <section className="p-4 border-t border-line">
            <h2 className="text-sm text-mute mb-2">Saved versions</h2>
            {snapshots.length === 0 ? (
              <p className="text-sm text-mute">Versions appear here a few seconds after someone types.</p>
            ) : (
              <ul className="space-y-1">
                {snapshots.map((s) => (
                  <li key={s._id} className="flex items-center justify-between text-sm">
                    <span className="text-mute">
                      {new Date(s.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {s.savedBy}
                    </span>
                    <button onClick={() => restore(s.content)} className="hover:text-accent">Restore</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
