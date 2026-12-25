import { createApp } from './app.ts';
import { connect, prepare } from './start.ts';

/** Entry point on Vercel. scripts/build-vercel.ts bundles it and puts the built page in __TEMPLATE__. */
declare const __TEMPLATE__: string;

const app = createApp(__TEMPLATE__);
let ready: Promise<void> | null = null;

export default async function handler(req: Parameters<typeof app>[0], res: Parameters<typeof app>[1]) {
  try {
    ready ??= connect().then(prepare);
    await ready;
  } catch (err) {
    ready = null; // the next request tries again
    console.error(`Can't reach MongoDB. Check MONGODB_URI and Network Access in Atlas. (${(err as Error).message})`);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end('The site can’t reach its database right now. Try again in a minute.');
    return;
  }
  app(req, res);
}
