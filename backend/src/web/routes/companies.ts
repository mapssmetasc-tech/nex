import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { authRequired, roleRequired } from '../../middleware/auth.js';
import { companySchema } from '../../utils/validators.js';

export function companiesRouter(_io: SocketIOServer) {
  const r = Router();

  r.post('/', authRequired, roleRequired('BUSINESS_OWNER', 'SUPER_ADMIN'), async (req, res) => {
    const parsed = companySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const data = parsed.data;
    const company = await prisma.company.create({ data: { ...data, ownerId: req.auth!.userId } });
    return res.status(201).json({ company });
  });

  r.get('/', authRequired, async (_req, res) => {
    const companies = await prisma.company.findMany({});
    return res.json({ companies });
  });

  r.get('/:id', authRequired, async (req, res) => {
    const company = await prisma.company.findUnique({ where: { id: String(req.params.id) }, include: { employees: true, posts: true } });
    if (!company) return res.status(404).json({ error: 'Not found' });
    return res.json({ company });
  });

  return r;
}
