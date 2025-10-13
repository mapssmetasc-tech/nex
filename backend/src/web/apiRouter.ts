import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { companiesRouter } from './routes/companies.js';
import { connectionsRouter } from './routes/connections.js';
import { postsRouter } from './routes/posts.js';
import { listingsRouter } from './routes/listings.js';
import { crmRouter } from './routes/crm.js';
import { projectsRouter } from './routes/projects.js';
import { invoicesRouter } from './routes/invoices.js';
import { uploadsRouter } from './routes/uploads.js';
import { adminRouter } from './routes/admin.js';

export function router(io: SocketIOServer) {
  const r = Router();
  r.use('/auth', authRouter(io));
  r.use('/users', usersRouter(io));
  r.use('/companies', companiesRouter(io));
  r.use('/connections', connectionsRouter(io));
  r.use('/posts', postsRouter(io));
  r.use('/listings', listingsRouter(io));
  r.use('/crm', crmRouter(io));
  r.use('/projects', projectsRouter(io));
  r.use('/invoices', invoicesRouter(io));
  r.use('/uploads', uploadsRouter(io));
  r.use('/admin', adminRouter(io));
  return r;
}
