import { createInterface } from 'node:readline';
import mongoose from 'mongoose';
import { hashPassword } from './auth.ts';
import { UserModel, SessionModel } from './models.ts';
import { connect } from './start.ts';

/** Creates the admin, or resets the password if the email already exists. */
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let hidden = false;
const write = (rl as any)._writeToOutput?.bind(rl);
(rl as any)._writeToOutput = (s: string) => {
  if (!hidden || /[\r\n]/.test(s)) write?.(s);
};
const ask = (q: string, hide = false) =>
  new Promise<string>((done) => {
    rl.question(q, (a) => {
      hidden = false;
      if (hide) console.log();
      done(a.trim());
    });
    hidden = hide;
  });

const email = await ask('Admin email: ');
const password = await ask('Password (12 characters or more, hidden as you type): ', true);
rl.close();
if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 12) {
  console.error('Use a valid email and a password of 12 characters or more.');
  process.exit(1);
}
await connect();
const user = await UserModel.findOneAndUpdate(
  { email: email.toLowerCase() },
  { $set: { passwordHash: await hashPassword(password) } },
  { upsert: true, returnDocument: 'after' },
);
await SessionModel.deleteMany({ user: user!._id });
await mongoose.disconnect();
console.log(`Done. Log in at /admin with ${email}.`);
