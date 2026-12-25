import { randomUUID } from 'node:crypto';
import { open, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import multer from 'multer';
import sharp from 'sharp';
import { env } from './env.ts';
import { deleteFiles, saveFile } from './files.ts';
import { MediaModel } from './models.ts';

export const receive = multer({ dest: tmpdir(), limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 1 } }).single('file');

export class UploadError extends Error {}

/** Looks at the file's first bytes. The name and declared type can't be trusted. */
async function sniff(file: string) {
  const fh = await open(file);
  const b = Buffer.alloc(16);
  await fh.read(b, 0, 16, 0);
  await fh.close();
  const ascii = b.toString('latin1');
  if (ascii.startsWith('%PDF-')) return 'pdf';
  if (ascii.slice(4, 8) === 'ftyp' && !/^(avif|avis|heic|heix|mif1)/.test(ascii.slice(8))) return 'mp4';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'webm';
  if (ascii.startsWith('\x89PNG') || ascii.startsWith('\xff\xd8\xff') || ascii.startsWith('GIF8') || ascii.slice(8, 12) === 'WEBP' || ascii.slice(4, 12) === 'ftypavif')
    return 'image';
  return null;
}

export async function storeUpload(file: Express.Multer.File, wanted: 'media' | 'pdf') {
  try {
    const kind = await sniff(file.path);
    const id = randomUUID();
    const name = Buffer.from(file.originalname, 'latin1').toString('utf8').slice(0, 200);

    if (wanted === 'pdf') {
      if (kind !== 'pdf') throw new UploadError('Choose a PDF file.');
      await saveFile(`${id}.pdf`, file.path);
      return MediaModel.create({ url: `/uploads/${id}.pdf`, type: 'pdf', name, size: file.size, files: [`${id}.pdf`] });
    }
    if (kind === 'mp4' || kind === 'webm') {
      await saveFile(`${id}.${kind}`, file.path);
      return MediaModel.create({ url: `/uploads/${id}.${kind}`, type: 'video', name, size: file.size, files: [`${id}.${kind}`] });
    }
    if (kind !== 'image') throw new UploadError('Choose a JPG, PNG, WebP, AVIF or GIF image, or an MP4 or WebM video.');

    // Re-encoding strips location data and anything hidden in the file.
    const source = sharp(file.path, { limitInputPixels: 80_000_000 }).rotate();
    const resize = (width: number, quality: number) =>
      source.clone().resize({ width, withoutEnlargement: true }).webp({ quality }).toBuffer({ resolveWithObject: true });
    let large, small;
    try {
      [large, small] = await Promise.all([resize(2200, 82), resize(900, 78)]);
    } catch {
      throw new UploadError('This image could not be read. Export it again as JPG or PNG.');
    }
    await Promise.all([saveFile(`${id}.webp`, large.data), saveFile(`${id}-s.webp`, small.data)]);
    return MediaModel.create({
      url: `/uploads/${id}.webp`,
      thumb: `/uploads/${id}-s.webp`,
      type: 'image',
      name,
      size: large.data.length,
      width: large.info.width,
      height: large.info.height,
      files: [`${id}.webp`, `${id}-s.webp`],
    });
  } finally {
    await rm(file.path, { force: true });
  }
}

export const removeFiles = deleteFiles;
