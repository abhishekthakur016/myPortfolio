import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { NextFunction, Request, Response } from 'express';
import type { Types } from 'mongoose';
import { env } from './env.ts';
import { SessionModel, UserModel } from './models.ts';

const derive = promisify(scrypt) as (p: string, s: Buffer, n: number, o: object) => Promise<Buffer>;
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 128 * 1024 * 1024 };
const COOKIE = 'pf_session';
const DAYS = 7;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password.normalize(), salt, 64, COST)).toString('hex')}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  const expected = Buffer.from(hash, 'hex');
  return timingSafeEqual(await derive(password.normalize(), Buffer.from(salt, 'hex'), 64, COST), expected);
}

/** Compared against when the email is unknown, so both cases take the same time. */
const decoy = hashPassword(randomBytes(12).toString('hex'));

export async function verifyLogin(email: string, password: string) {
  const user = await UserModel.findOne({ email: email.toLowerCase().trim() });
  const ok = await checkPassword(password, user?.passwordHash ?? (await decoy));
  return user && ok ? user : null;
}

const sha = (v: string) => createHash('sha256').update(v).digest('hex');
const cookieOptions = { httpOnly: true, sameSite: 'strict' as const, secure: env.production, path: '/' };

export async function startSession(res: Response, user: Types.ObjectId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await SessionModel.create({ tokenHash: sha(token), user, expiresAt });
  res.cookie(COOKIE, token, { ...cookieOptions, expires: expiresAt });
}

const readToken = (req: Request) =>
  req.headers.cookie
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);

export async function currentUser(req: Request) {
  const token = readToken(req);
  if (!token) return null;
  const session = await SessionModel.findOne({ tokenHash: sha(token), expiresAt: { $gt: new Date() } });
  return session ? UserModel.findById(session.user) : null;
}

export async function endSession(req: Request, res: Response) {
  const token = readToken(req);
  if (token) await SessionModel.deleteOne({ tokenHash: sha(token) });
  res.clearCookie(COOKIE, cookieOptions);
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = await currentUser(req);
  if (!user) {
    res.status(401).json({ error: 'Your session has ended. Log in again.' });
    return;
  }
  res.locals.user = user;
  res.setHeader('Cache-Control', 'no-store');
  next();
}

/** Refuses writes that another website triggers in the visitor's browser. */
export function sameOrigin(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  let ok = req.headers['x-requested-with'] === 'portfolio';
  const fetchSite = req.headers['sec-fetch-site'];
  if (ok && fetchSite) {
    // Set by the browser itself, and still right when a proxy changes the host name.
    ok = fetchSite === 'same-origin';
  } else if (ok && origin) {
    try {
      ok = new URL(origin).host === req.headers.host;
    } catch {
      ok = false;
    }
  }
  if (!ok) {
    res.status(403).json({ error: 'This request was refused because it came from another site.' });
    return;
  }
  next();
}
