import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { authRequired, roleRequired } from '../../middleware/auth.js';

export function adminRouter(_io: SocketIOServer) {
  const r = Router();

  r.get('/overview', authRequired, roleRequired('SUPER_ADMIN'), async (_req, res) => {
    const [users, companies, posts, listings] = await Promise.all([
      prisma.user.count(),
      prisma.company.count(),
      prisma.post.count(),
      prisma.businessListing.count(),
    ]);
    return res.json({ users, companies, posts, listings });
  });

  r.post('/verify-company/:id', authRequired, roleRequired('SUPER_ADMIN'), async (req, res) => {
    const id = String(req.params.id);
    const company = await prisma.company.update({ where: { id }, data: { verified: true } });
    return res.json({ company });
  });

  return r;
}
