import { createReadStream } from 'node:fs';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { env } from './env.ts';

/** Uploaded files live in MongoDB, next to the content, so they survive on hosts without a lasting disk. */
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db!, { bucketName: 'files' });

const TYPES: Record<string, string> = { webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf' };
const typeOf = (name: string) => TYPES[name.split('.').pop() ?? ''] ?? 'application/octet-stream';

export async function saveFile(name: string, source: Buffer | string) {
  const input = typeof source === 'string' ? createReadStream(source) : Readable.from([source]);
  await pipeline(input, bucket().openUploadStream(name));
}

export async function deleteFiles(names: string[]) {
  const b = bucket();
  for await (const f of b.find({ filename: { $in: names } })) await b.delete(f._id);
}

/** Sends a file, including the partial requests that Safari needs to play video. */
export async function sendFile(req: Request, res: Response, name: string, downloadAs?: string): Promise<boolean> {
  if (!/^[\w-]+\.\w+$/.test(name)) return false;
  const [file] = await bucket().find({ filename: name }).limit(1).toArray();
  if (downloadAs) res.attachment(downloadAs);

  if (!file) {
    // Files from before uploads moved into the database.
    const old = path.join(env.uploadDir, name);
    const found = await access(old).then(() => true, () => false);
    if (found) await new Promise<void>((done, fail) => res.sendFile(old, { cacheControl: false }, (e) => (e ? fail(e) : done())));
    return found;
  }

  res.setHeader('Content-Type', typeOf(name));
  res.setHeader('Accept-Ranges', 'bytes');
  let start = 0;
  let end = file.length - 1;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
    } else {
      start = Math.max(0, file.length - Number(range[2]));
    }
    if (start > end) {
      res.status(416).setHeader('Content-Range', `bytes */${file.length}`);
      res.end();
      return true;
    }
    res.status(206).setHeader('Content-Range', `bytes ${start}-${end}/${file.length}`);
  }
  res.setHeader('Content-Length', end - start + 1);
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  await pipeline(bucket().openDownloadStream(file._id, { start, end: end + 1 }), res).catch((e) => {
    // The visitor closed the page or skipped ahead in a video.
    if (e.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw e;
  });
  return true;
}
