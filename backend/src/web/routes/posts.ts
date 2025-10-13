import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { authRequired } from '../../middleware/auth.js';
import { postSchema } from '../../utils/validators.js';

export function postsRouter(io: SocketIOServer) {
  const r = Router();

  r.post('/', authRequired, async (req, res) => {
    const parsed = postSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const data = parsed.data;
    const post = await prisma.post.create({ data: { content: data.content, mediaUrl: data.mediaUrl, companyId: data.companyId, userId: req.auth!.userId } });
    io.emit('feed:new_post', { postId: post.id });
    return res.status(201).json({ post });
  });

  r.get('/feed', authRequired, async (_req, res) => {
    const posts = await prisma.post.findMany({ orderBy: { createdAt: 'desc' }, include: { user: true } });
    return res.json({ posts });
  });

  r.post('/:id/like', authRequired, async (req, res) => {
    const id = String(req.params.id);
    const existing = await prisma.postLike.findFirst({ where: { postId: id, userId: req.auth!.userId } });
    if (existing) return res.status(409).json({ error: 'Already liked' });
    await prisma.$transaction([
      prisma.postLike.create({ data: { postId: id, userId: req.auth!.userId } }),
      prisma.post.update({ where: { id }, data: { likesCount: { increment: 1 } } }),
    ]);
    io.emit('feed:like', { postId: id });
    return res.json({ ok: true });
  });

  r.post('/:id/comment', authRequired, async (req, res) => {
    const id = String(req.params.id);
    const content = String(req.body?.content || '');
    if (!content) return res.status(400).json({ error: 'Content required' });
    const comment = await prisma.comment.create({ data: { postId: id, userId: req.auth!.userId, content } });
    io.emit('feed:comment', { postId: id, commentId: comment.id });
    return res.json({ comment });
  });

  return r;
}
