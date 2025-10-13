import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { authRequired } from '../../middleware/auth.js';
import { invoiceSchema } from '../../utils/validators.js';

export function invoicesRouter(_io: SocketIOServer) {
  const r = Router();

  r.get('/', authRequired, async (req, res) => {
    const companyId = String(req.query.companyId || '');
    const invoices = await prisma.invoice.findMany({ where: { companyId } });
    return res.json({ invoices });
  });

  r.post('/', authRequired, async (req, res) => {
    const parsed = invoiceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const invoice = await prisma.invoice.create({ data: parsed.data });
    return res.status(201).json({ invoice });
  });

  return r;
}
