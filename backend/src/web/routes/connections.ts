import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { authRequired } from '../../middleware/auth.js';

export function connectionsRouter(io: SocketIOServer) {
  const r = Router();

  r.post('/request/:userId', authRequired, async (req, res) => {
    const receiverId = String(req.params.userId);
    if (receiverId === req.auth!.userId) return res.status(400).json({ error: 'Cannot connect to self' });
    const existing = await prisma.connection.findFirst({ where: { requesterId: req.auth!.userId, receiverId } });
    if (existing) return res.status(409).json({ error: 'Already requested' });
    const conn = await prisma.connection.create({ data: { requesterId: req.auth!.userId, receiverId, status: 'PENDING' } });
    io.emit('notification', { type: 'connection_request', toUserId: receiverId, data: { fromUserId: req.auth!.userId } });
    return res.status(201).json({ connection: conn });
  });

  r.post('/:id/accept', authRequired, async (req, res) => {
    const id = String(req.params.id);
    const conn = await prisma.connection.findUnique({ where: { id } });
    if (!conn || conn.receiverId !== req.auth!.userId) return res.status(404).json({ error: 'Not found' });
    const updated = await prisma.connection.update({ where: { id }, data: { status: 'ACCEPTED' } });
    io.emit('notification', { type: 'connection_accept', toUserId: conn.requesterId, data: { byUserId: req.auth!.userId } });
    return res.json({ connection: updated });
  });

  r.post('/:id/decline', authRequired, async (req, res) => {
    const id = String(req.params.id);
    const conn = await prisma.connection.findUnique({ where: { id } });
    if (!conn || conn.receiverId !== req.auth!.userId) return res.status(404).json({ error: 'Not found' });
    const updated = await prisma.connection.update({ where: { id }, data: { status: 'DECLINED' } });
    return res.json({ connection: updated });
  });

  r.get('/me', authRequired, async (req, res) => {
    const connections = await prisma.connection.findMany({
      where: { OR: [{ requesterId: req.auth!.userId }, { receiverId: req.auth!.userId }], status: 'ACCEPTED' },
    });
    return res.json({ connections });
  });

  return r;
}
