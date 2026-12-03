import { Router } from 'express';
import mongoose from 'mongoose';
import Room from '../models/Room.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const LANGUAGES = ['javascript', 'typescript', 'python', 'java', 'cpp', 'html', 'css', 'json'];

router.post('/', async (req, res) => {
  const { name, language = 'javascript' } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Room name is required' });
  if (!LANGUAGES.includes(language)) return res.status(400).json({ error: 'Unsupported language' });
  const room = await Room.create({ name, language, owner: req.user.id });
  res.status(201).json({ room });
});

// Rooms the user owns
router.get('/', async (req, res) => {
  const rooms = await Room.find({ owner: req.user.id })
    .select('name language updatedAt')
    .sort({ updatedAt: -1 });
  res.json({ rooms });
});

router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Room not found' });
  const room = await Room.findById(req.params.id).select('name language owner');
  if (!room) return res.status(404).json({ error: 'Room not found' });
  res.json({ room });
});

router.get('/:id/snapshots', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Room not found' });
  const room = await Room.findById(req.params.id).select('snapshots');
  if (!room) return res.status(404).json({ error: 'Room not found' });
  res.json({ snapshots: [...room.snapshots].reverse() });
});

export default router;
