import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import authRoutes from './routes/auth.js';
import roomRoutes from './routes/rooms.js';
import { registerSocket } from './socket.js';

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const app = express();
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: CLIENT_URL } });
registerSocket(io);

await mongoose.connect(process.env.MONGO_URI);
const port = process.env.PORT || 5000;
server.listen(port, () => console.log(`CodeRoom server running on :${port}`));
