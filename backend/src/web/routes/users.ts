import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { authRequired } from '../../middleware/auth.js';

export function usersRouter(_io: SocketIOServer) {
  const r = Router();

  r.get('/me', authRequired, async (req, res) => {
    const me = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!me) return res.status(404).json({ error: 'Not found' });
    return res.json({ user: { id: me.id, email: me.email, role: me.role, profileData: me.profileData, isVerified: me.isVerified } });
  });

  r.put('/me', authRequired, async (req, res) => {
    const profileData = req.body?.profileData ?? {};
    const user = await prisma.user.update({ where: { id: req.auth!.userId }, data: { profileData } });
    return res.json({ user: { id: user.id, email: user.email, role: user.role, profileData: user.profileData } });
  });

  r.get('/search', authRequired, async (req, res) => {
    const q = String(req.query.q || '');
    const users = await prisma.user.findMany({ where: { email: { contains: q, mode: 'insensitive' } }, take: 20 });
    return res.json({ users: users.map(u => ({ id: u.id, email: u.email, role: u.role })) });
  });

  return r;
}
