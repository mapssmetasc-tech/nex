import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { authRequired } from '../../middleware/auth.js';
import { projectSchema, taskSchema } from '../../utils/validators.js';

export function projectsRouter(_io: SocketIOServer) {
  const r = Router();

  r.get('/', authRequired, async (req, res) => {
    const companyId = String(req.query.companyId || '');
    const projects = await prisma.project.findMany({ where: { companyId }, include: { tasks: true } });
    return res.json({ projects });
  });

  r.post('/', authRequired, async (req, res) => {
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const project = await prisma.project.create({ data: parsed.data });
    return res.status(201).json({ project });
  });

  r.post('/tasks', authRequired, async (req, res) => {
    const parsed = taskSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const task = await prisma.projectTask.create({ data: parsed.data });
    return res.status(201).json({ task });
  });

  return r;
}
