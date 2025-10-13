import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { authRequired } from '../../middleware/auth.js';

const uploadDir = process.env.UPLOAD_DIR || 'uploads';
fs.mkdirSync(path.join(process.cwd(), uploadDir), { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.join(process.cwd(), uploadDir)),
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, unique + ext);
  },
});

const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (!/\.(jpg|jpeg|png|gif|pdf|docx?)$/i.test(file.originalname)) {
    return cb(new Error('Unsupported file type'));
  }
  cb(null, true);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

export function uploadsRouter(_io: SocketIOServer) {
  const r = Router();

  r.post('/', authRequired, upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const url = `/uploads/${req.file.filename}`;
    return res.status(201).json({ url });
  });

  return r;
}
