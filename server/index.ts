import mongoose from 'mongoose';
import { createApp } from './app.ts';
import { env } from './env.ts';
import { mailReady } from './mail.ts';
import { connect, prepare } from './start.ts';

try {
  await connect();
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
} catch (err) {
  console.error(`Can't reach MongoDB. Check MONGODB_URI. (${(err as Error).message})`);
  process.exit(1);
}
await prepare();

const server = createApp().listen(env.port, () => {
  console.log(`Portfolio running at http://localhost:${env.port}`);
  if (!mailReady) console.log('Email is off: messages are saved in the inbox, but no notifications are sent. Add the SMTP settings to turn it on.');
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => mongoose.disconnect().then(() => process.exit(0))));
}
