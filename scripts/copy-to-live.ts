/** Copies content, uploads and the admin login from this computer's database to the live one. */
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../server/env.ts';

const live = process.env.LIVE_MONGODB_URI ?? '';
const stop = (text: string): never => {
  console.error(text);
  process.exit(1);
};
if (!live) stop('Add LIVE_MONGODB_URI to .env first: the connection string from Atlas, with /portfolio before the "?".');
if (live === env.mongo) stop('LIVE_MONGODB_URI and MONGODB_URI are the same database, so there is nothing to copy.');

const open = (uri: string, name: string) =>
  mongoose.createConnection(uri, { serverSelectionTimeoutMS: 10_000 }).asPromise()
    .catch((e) => stop(`Can't reach the ${name} database. ${e.message.replace(/\/\/[^@/]*@/g, '//***@')}`));
const from = await open(env.mongo, 'local');
const to = await open(live, 'live');
if (!(await from.db!.collection('sites').countDocuments())) stop('The local database has no content yet. Run npm run dev once first.');

console.log(`From: ${from.host}/${from.name}`);
console.log(`To:   ${to.host}/${to.name}`);
console.log('The live site’s content, projects and uploads will be replaced. Its messages stay.');
const rl = createInterface({ input: process.stdin, output: process.stdout });
const answer = await rl.question('Type yes to continue: ');
rl.close();
if (answer.trim().toLowerCase() !== 'yes') stop('Nothing was changed.');

const replace = async (name: string) => {
  const rows = await from.db!.collection(name).find().toArray();
  await to.db!.collection(name).deleteMany({});
  if (rows.length) await to.db!.collection(name).insertMany(rows);
  return rows;
};

// Files go first, so the live content never points at something that isn't there yet.
const source = new mongoose.mongo.GridFSBucket(from.db!, { bucketName: 'files' });
const target = new mongoose.mongo.GridFSBucket(to.db!, { bucketName: 'files' });
const media = await from.db!.collection('media').find().toArray();
let copied = 0;
for (const name of media.flatMap((m) => (m.files ?? []) as string[])) {
  if (await to.db!.collection('files.files').findOne({ filename: name })) continue;
  const inDb = await from.db!.collection('files.files').findOne({ filename: name });
  const chunks: Buffer[] = [];
  if (inDb) for await (const c of source.openDownloadStream(inDb._id)) chunks.push(c);
  else {
    const disk = await readFile(path.join(env.uploadDir, path.basename(name))).catch(() => null);
    if (!disk) {
      console.warn(`Skipped ${name}: the file is missing on this computer.`);
      continue;
    }
    chunks.push(disk);
  }
  await new Promise<void>((done, fail) => target.openUploadStream(name).on('finish', done).on('error', fail).end(Buffer.concat(chunks)));
  copied++;
}
await replace('media');
const projects = await replace('projects');
await replace('sites');

let admin = 'The live site already has an admin, so its login stays the same.';
if (!(await to.db!.collection('users').countDocuments())) {
  const users = await replace('users');
  admin = users.length ? 'Your local admin login now works on the live site too.' : 'No admin exists yet. Run npm run admin:create, then this again.';
}
await from.close();
await to.close();
console.log(`Done: ${projects.length} projects, ${copied} new files. ${admin}`);
