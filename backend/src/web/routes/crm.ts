import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { authRequired } from '../../middleware/auth.js';
import { crmContactSchema } from '../../utils/validators.js';

export function crmRouter(_io: SocketIOServer) {
  const r = Router();

  r.get('/contacts', authRequired, async (req, res) => {
    const companyId = String(req.query.companyId || '');
    const contacts = await prisma.crmContact.findMany({ where: { companyId } });
    return res.json({ contacts });
  });

  r.post('/contacts', authRequired, async (req, res) => {
    const parsed = crmContactSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const contact = await prisma.crmContact.create({ data: parsed.data });
    return res.status(201).json({ contact });
  });

  return r;
}
