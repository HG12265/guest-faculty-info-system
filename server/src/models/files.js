import { randomUUID } from 'node:crypto';
import { mkdir, open, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { config } from '../config.js';
import { HttpError } from '../middleware/http.js';

const staging = path.join(config.uploads, '.incoming');
export const filePath = name => path.join(config.uploads, name);

export async function removeFile(location) {
  if (location) await rm(location, { force: true }).catch(error => console.error('File cleanup failed', error.code));
}

export function upload(fileSize, extensions) {
  return multer({
    storage: multer.diskStorage({
      destination(req, file, done) {
        mkdir(staging, { recursive: true, mode: 0o700 }).then(() => done(null, staging), done);
      },
      filename(req, file, done) { done(null, `${Date.now()}-${randomUUID()}`); },
    }),
    limits: { fileSize, files: 1, fields: 0, parts: 2 },
    fileFilter(req, file, done) {
      const extension = path.extname(file.originalname).toLowerCase();
      return extensions.includes(extension) ? done(null, true) : done(new HttpError(415, `Choose a ${extensions.join(', ')} file.`));
    },
  }).single('file');
}

export function requireFile(req) {
  if (!req.file) throw new HttpError(400, 'Select a file to upload.');
  return req.file;
}

async function verifyPdf(location) {
  const file = await open(location, 'r');
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(8), 0, 8, 0);
    if (bytesRead < 8 || !/^%PDF-[12]\.\d$/.test(buffer.toString('ascii'))) throw new HttpError(415, 'Choose a valid PDF file.');
  } finally {
    await file.close();
  }
}

export async function storeFile(file, kind) {
  const name = `${Date.now()}-${randomUUID()}.${kind === 'photo' ? 'webp' : 'pdf'}`;
  const location = filePath(name);
  try {
    if (kind === 'photo') {
      try {
        const image = sharp(file.path, { limitInputPixels: 25_000_000, failOn: 'error' });
        if (!['jpeg', 'png', 'webp'].includes((await image.metadata()).format)) throw new Error('Unsupported image');
        await image.rotate().resize(960, 960, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toFile(location);
      } catch {
        throw new HttpError(415, 'Choose a valid JPEG, PNG or WebP image under 25 megapixels.');
      }
    } else {
      await verifyPdf(file.path);
      await rename(file.path, location);
    }
    return name;
  } catch (error) {
    await removeFile(location);
    throw error;
  } finally {
    await removeFile(file.path);
  }
}

export function sendFile(res, name, kind, attachmentName) {
  if (!name) throw new HttpError(404, 'File not found.');
  const location = filePath(path.basename(name));
  if (kind === 'photo') return res.type('webp').sendFile(location, { cacheControl: false });
  return res.download(location, attachmentName, { cacheControl: false });
}
