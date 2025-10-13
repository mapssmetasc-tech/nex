import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../../config/prisma.js';
import { authRequired } from '../../middleware/auth.js';
import { listingSchema, reviewSchema } from '../../utils/validators.js';

export function listingsRouter(_io: SocketIOServer) {
  const r = Router();

  r.post('/', authRequired, async (req, res) => {
    const parsed = listingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const data = parsed.data;
    const listing = await prisma.businessListing.create({ data: { ...data } });
    return res.status(201).json({ listing });
  });

  r.get('/', async (req, res) => {
    const { q, category, location, minRating } = req.query as Record<string, string | undefined>;
    const listings = await prisma.businessListing.findMany({
      where: {
        AND: [
          q ? { company: { name: { contains: q, mode: 'insensitive' } } } : {},
          category ? { category } : {},
          location ? { location } : {},
          minRating ? { rating: { gte: Number(minRating) } } : {},
        ],
      },
      include: { company: true },
      take: 50,
    });
    return res.json({ listings });
  });

  r.get('/:id', async (req, res) => {
    const id = String(req.params.id);
    const listing = await prisma.businessListing.findUnique({ where: { id }, include: { reviews: true, company: true } });
    if (!listing) return res.status(404).json({ error: 'Not found' });
    return res.json({ listing });
  });

  r.post('/:id/reviews', authRequired, async (req, res) => {
    const id = String(req.params.id);
    const parsed = reviewSchema.safeParse({ ...req.body, listingId: id });
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const { rating, comment } = parsed.data;
    const review = await prisma.review.create({ data: { listingId: id, userId: req.auth!.userId, rating, comment } });
    await prisma.businessListing.update({ where: { id }, data: { reviewsCount: { increment: 1 }, rating: { increment: 0 } } });
    return res.status(201).json({ review });
  });

  return r;
}
