import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { registerSchema, loginSchema } from '../../utils/validators.js';
import bcrypt from 'bcryptjs';
import { signJwt } from '../../utils/jwt.js';

export function authRouter(_io: SocketIOServer) {
  const r = Router();

  r.post('/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const { email, password, role, profileData } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { email, passwordHash, role, profileData } });
    // create verification token
    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24);
    await prisma.verificationToken.create({ data: { userId: user.id, type: 'EMAIL_VERIFY', token, expiresAt } });
    // In production, send email; here, return token for demo
    return res.status(201).json({ user: { id: user.id, email: user.email, role: user.role }, verifyToken: token });
  });

  r.post('/verify', async (req, res) => {
    const { token } = req.body as { token?: string };
    if (!token) return res.status(400).json({ error: 'Token required' });
    const vt = await prisma.verificationToken.findUnique({ where: { token } });
    if (!vt || vt.type !== 'EMAIL_VERIFY' || vt.expiresAt < new Date()) {
      return res.status(400).json({ error: 'Invalid token' });
    }
    await prisma.user.update({ where: { id: vt.userId }, data: { isVerified: true } });
    await prisma.verificationToken.delete({ where: { id: vt.id } });
    return res.json({ ok: true });
  });

  r.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    const token = signJwt({ userId: user.id, role: user.role });
    return res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
  });

  r.post('/password/request-reset', async (req, res) => {
    const { email } = req.body as { email?: string };
    if (!email) return res.status(400).json({ error: 'Email required' });
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      const expiresAt = new Date(Date.now() + 1000 * 60 * 30);
      await prisma.verificationToken.create({ data: { userId: user.id, type: 'PASSWORD_RESET', token, expiresAt } });
      return res.json({ ok: true, resetToken: token });
    }
    return res.json({ ok: true });
  });

  r.post('/password/reset', async (req, res) => {
    const { token, password } = req.body as { token?: string; password?: string };
    if (!token || !password) return res.status(400).json({ error: 'Token and password required' });
    const vt = await prisma.verificationToken.findUnique({ where: { token } });
    if (!vt || vt.type !== 'PASSWORD_RESET' || vt.expiresAt < new Date()) {
      return res.status(400).json({ error: 'Invalid token' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.update({ where: { id: vt.userId }, data: { passwordHash } });
    await prisma.verificationToken.delete({ where: { id: vt.id } });
    return res.json({ ok: true });
  });

  return r;
}
