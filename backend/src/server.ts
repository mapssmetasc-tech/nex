import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import { router as apiRouter } from './web/apiRouter.js';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.APP_URL || '*',
    credentials: true,
  },
});

// simple in-memory map for userId -> socketId(s)
const userIdToSockets = new Map<string, Set<string>>();

io.on('connection', (socket) => {
  socket.on('auth', (userId: string) => {
    if (!userId) return;
    if (!userIdToSockets.has(userId)) userIdToSockets.set(userId, new Set());
    userIdToSockets.get(userId)!.add(socket.id);
  });
  socket.on('disconnect', () => {
    for (const [userId, sockets] of userIdToSockets.entries()) {
      if (sockets.has(socket.id)) {
        sockets.delete(socket.id);
        if (sockets.size === 0) userIdToSockets.delete(userId);
        break;
      }
    }
  });
});

export function emitToUser(userId: string, event: string, payload: unknown) {
  const sockets = userIdToSockets.get(userId);
  if (!sockets) return;
  for (const socketId of sockets) io.to(socketId).emit(event, payload);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(helmet());
app.use(cors({ origin: process.env.APP_URL || '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const limiter = rateLimit({ windowMs: 60_000, max: 200 });
app.use(limiter);

// Static serving of uploads
const uploadDir = process.env.UPLOAD_DIR || 'uploads';
app.use('/uploads', express.static(path.join(__dirname, '..', uploadDir)));

// API routes
app.use('/api', apiRouter(io));

// Health
app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

const port = Number(process.env.PORT || 4000);
server.listen(port, () => {
  console.log(`Server listening on :${port}`);
});
