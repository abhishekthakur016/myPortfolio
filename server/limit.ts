import { createHash } from 'node:crypto';
import { rateLimit, type Options, type Store } from 'express-rate-limit';
import { Schema, model } from 'mongoose';

const CountModel = model('RateCount', new Schema({ _id: String, hits: Number, resetAt: { type: Date, expires: 0 } }, { versionKey: false }));

/** Counts in the database, because one visitor's requests can reach different copies of the server. */
class DbStore implements Store {
  localKeys = false;
  prefix: string;
  private windowMs = 0;
  constructor(name: string) {
    this.prefix = name;
  }
  init(options: Options) {
    this.windowMs = options.windowMs;
  }
  /** Hashed, so visitors' addresses aren't kept. */
  private id = (key: string) => createHash('sha256').update(`${this.prefix}:${key}`).digest('hex');

  async increment(key: string) {
    const now = new Date();
    const reset = new Date(now.getTime() + this.windowMs);
    const running = { $gt: ['$resetAt', now] };
    const update = () =>
      CountModel.findOneAndUpdate(
        { _id: this.id(key) },
        [{ $set: { hits: { $cond: [running, { $add: ['$hits', 1] }, 1] }, resetAt: { $cond: [running, '$resetAt', reset] } } }],
        { upsert: true, returnDocument: 'after', updatePipeline: true },
      ).lean();
    // Two first requests at once can collide on the insert. The second try finds the record.
    const row = await update().catch((e) => (e.code === 11000 ? update() : Promise.reject(e)));
    return { totalHits: row!.hits!, resetTime: row!.resetAt! };
  }
  async decrement(key: string) {
    await CountModel.updateOne({ _id: this.id(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
  }
  async resetKey(key: string) {
    await CountModel.deleteOne({ _id: this.id(key) });
  }
}

export const limiter = (name: string, options: Partial<Options>) =>
  rateLimit({ standardHeaders: 'draft-8', legacyHeaders: false, store: new DbStore(name), ...options });
