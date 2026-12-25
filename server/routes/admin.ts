import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { fieldErrors, projectSchema, siteSchema, type Project } from '../../shared/schema.ts';
import { checkPassword, currentUser, endSession, hashPassword, requireAdmin, startSession, verifyLogin } from '../auth.ts';
import { getSiteDoc } from '../content.ts';
import { mailReady, sendMail } from '../mail.ts';
import { MediaModel, MessageModel, ProjectModel, SessionModel, SiteModel } from '../models.ts';
import { receive, removeFiles, storeUpload, UploadError } from '../uploads.ts';

export const adminRoutes = Router();

/* ---------- Session ---------- */

const loginLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 8,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Wait 15 minutes, then try again.' },
});

adminRoutes.post('/login', loginLimit, async (req, res) => {
  const { email, password } = req.body ?? {};
  const user =
    typeof email === 'string' && typeof password === 'string' && password.length <= 200 ? await verifyLogin(email, password) : null;
  if (!user) return void res.status(401).json({ error: 'That email and password don’t match.' });
  await startSession(res, user._id);
  res.json({ email: user.email });
});

adminRoutes.get('/me', async (req, res) => {
  const user = await currentUser(req);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ email: user?.email ?? null });
});

adminRoutes.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.json({ ok: true });
});

adminRoutes.use(requireAdmin);

adminRoutes.post('/password', async (req, res) => {
  const parsed = z.object({ current: z.string().max(200), next: z.string().min(12, 'Use at least 12 characters').max(200) }).safeParse(req.body);
  if (!parsed.success) return void res.status(422).json({ error: 'Check the highlighted fields.', fields: fieldErrors(parsed.error) });
  const { user } = res.locals;
  if (!(await checkPassword(parsed.data.current, user.passwordHash))) {
    return void res.status(422).json({ error: 'Check the highlighted fields.', fields: { current: 'This isn’t your current password' } });
  }
  user.passwordHash = await hashPassword(parsed.data.next);
  await user.save();
  await SessionModel.deleteMany({ user: user._id });
  await startSession(res, user._id);
  res.json({ ok: true });
});

/* ---------- Overview ---------- */

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const projectRow = (r: { _id: unknown; draft: unknown; published?: unknown; updatedAt?: Date }) => ({
  id: String(r._id),
  draft: r.draft as Project,
  live: Boolean(r.published),
  changed: !same(r.draft, r.published),
  updatedAt: r.updatedAt,
});

adminRoutes.get('/overview', async (_req, res) => {
  const [site, projects, unread, latest] = await Promise.all([
    getSiteDoc(),
    ProjectModel.find().sort({ order: 1, _id: 1 }).lean(),
    MessageModel.countDocuments({ read: false, archived: false }),
    MessageModel.find({ archived: false }).sort({ createdAt: -1 }).limit(4).lean(),
  ]);
  res.json({
    siteChanged: !same(site.draft, site.published),
    publishedAt: site.publishedAt,
    projects: projects.map(projectRow),
    unread,
    latest,
    mailReady,
  });
});

/* ---------- Site content ---------- */

const siteState = (doc: Awaited<ReturnType<typeof getSiteDoc>>) => ({
  draft: doc.draft,
  changed: !same(doc.draft, doc.published),
  publishedAt: doc.publishedAt,
  notifyEmail: doc.notifyEmail,
  mailReady,
});

adminRoutes.get('/site', async (_req, res) => {
  res.json(siteState(await getSiteDoc()));
});

adminRoutes.put('/site', async (req, res) => {
  const parsed = siteSchema.safeParse(req.body?.data);
  if (!parsed.success) return void res.status(422).json({ error: 'Check the highlighted fields.', fields: fieldErrors(parsed.error) });
  const set: Record<string, unknown> = { draft: parsed.data };
  if (req.body.publish === true) Object.assign(set, { published: parsed.data, publishedAt: new Date() });
  const doc = await SiteModel.findOneAndUpdate({ key: 'site' }, { $set: set }, { returnDocument: 'after' });
  res.json(siteState(doc!));
});

adminRoutes.post('/site/discard', async (_req, res) => {
  const doc = await getSiteDoc();
  doc.draft = structuredClone(doc.published);
  doc.markModified('draft');
  await doc.save();
  res.json(siteState(doc));
});

adminRoutes.put('/notify-email', async (req, res) => {
  const parsed = z.object({ email: z.union([z.literal(''), z.email('Enter a valid email address')]) }).safeParse(req.body);
  if (!parsed.success) return void res.status(422).json({ error: 'Enter a valid email address.', fields: fieldErrors(parsed.error) });
  await SiteModel.updateOne({ key: 'site' }, { notifyEmail: parsed.data.email });
  res.json({ ok: true });
});

/* ---------- Projects ---------- */

adminRoutes.param('id', (_req, res, next, id) => {
  if (!isValidObjectId(id)) return void res.status(404).json({ error: 'This item no longer exists.' });
  next();
});

adminRoutes.get('/projects', async (_req, res) => {
  res.json((await ProjectModel.find().sort({ order: 1, _id: 1 }).lean()).map(projectRow));
});

adminRoutes.get('/projects/:id', async (req, res) => {
  const row = await ProjectModel.findById(req.params.id).lean();
  if (!row) return void res.status(404).json({ error: 'This project no longer exists.' });
  res.json(projectRow(row));
});

async function parseProject(body: any, id?: string) {
  const parsed = projectSchema.safeParse(body?.data);
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  const taken = await ProjectModel.exists({
    ...(id && { _id: { $ne: id } }),
    $or: [{ 'draft.slug': parsed.data.slug }, { 'published.slug': parsed.data.slug }],
  });
  return taken ? { fields: { slug: 'Another project already uses this address' } as Record<string, string> } : { data: parsed.data };
}

adminRoutes.post('/projects', async (req, res) => {
  const { data, fields } = await parseProject(req.body);
  if (!data) return void res.status(422).json({ error: 'Check the highlighted fields.', fields });
  const last = await ProjectModel.findOne().sort({ order: -1 }).lean();
  const live = req.body.publish === true;
  const row = await ProjectModel.create({ order: (last?.order ?? -1) + 1, draft: data, published: live ? data : null, publishedAt: live ? new Date() : undefined });
  res.status(201).json(projectRow(row.toObject()));
});

adminRoutes.put('/projects/order', async (req, res) => {
  const parsed = z.array(z.string().refine((v) => isValidObjectId(v))).max(500).safeParse(req.body?.ids);
  if (!parsed.success) return void res.status(422).json({ error: 'The new order could not be read. Reload and try again.' });
  await ProjectModel.bulkWrite(parsed.data.map((_id, order) => ({ updateOne: { filter: { _id }, update: { $set: { order } } } })));
  res.json({ ok: true });
});

adminRoutes.put('/projects/:id', async (req, res) => {
  const { data, fields } = await parseProject(req.body, req.params.id);
  if (!data) return void res.status(422).json({ error: 'Check the highlighted fields.', fields });
  const set: Record<string, unknown> = { draft: data };
  if (req.body.publish === true) Object.assign(set, { published: data, publishedAt: new Date() });
  const row = await ProjectModel.findByIdAndUpdate(req.params.id, { $set: set }, { returnDocument: 'after' }).lean();
  if (!row) return void res.status(404).json({ error: 'This project no longer exists.' });
  res.json(projectRow(row));
});

adminRoutes.post('/projects/:id/unpublish', async (req, res) => {
  const row = await ProjectModel.findByIdAndUpdate(req.params.id, { $set: { published: null } }, { returnDocument: 'after' }).lean();
  if (!row) return void res.status(404).json({ error: 'This project no longer exists.' });
  res.json(projectRow(row));
});

adminRoutes.delete('/projects/:id', async (req, res) => {
  await ProjectModel.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
});

/* ---------- Media ---------- */

adminRoutes.get('/media', async (_req, res) => {
  res.json(await MediaModel.find().sort({ createdAt: -1 }).limit(500).lean());
});

adminRoutes.post('/media', receive, async (req, res) => {
  if (!req.file) throw new UploadError('Choose a file to upload.');
  res.status(201).json(await storeUpload(req.file, req.query.kind === 'pdf' ? 'pdf' : 'media'));
});

adminRoutes.delete('/media/:id', async (req, res) => {
  const item = await MediaModel.findById(req.params.id);
  if (!item) return void res.json({ ok: true });
  const [site, projects] = await Promise.all([getSiteDoc(), ProjectModel.find().lean()]);
  if (JSON.stringify([site.draft, site.published, projects]).includes(item.url)) {
    return void res.status(409).json({ error: 'This file is still used on the site. Replace it there first.' });
  }
  await removeFiles(item.files);
  await item.deleteOne();
  res.json({ ok: true });
});

/* ---------- Inbox ---------- */

adminRoutes.get('/messages', async (req, res) => {
  const archived = req.query.archived === '1';
  res.json({ items: await MessageModel.find({ archived }).sort({ createdAt: -1 }).limit(300).lean(), mailReady });
});

adminRoutes.patch('/messages/:id', async (req, res) => {
  const parsed = z.object({ read: z.boolean().optional(), archived: z.boolean().optional() }).safeParse(req.body);
  if (!parsed.success) return void res.status(422).json({ error: 'That change could not be saved.' });
  res.json(await MessageModel.findByIdAndUpdate(req.params.id, parsed.data, { returnDocument: 'after' }).lean());
});

adminRoutes.delete('/messages/:id', async (req, res) => {
  await MessageModel.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
});

adminRoutes.post('/messages/:id/reply', async (req, res) => {
  const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 10_000) : '';
  if (!body) return void res.status(422).json({ error: 'Write a reply first.' });
  if (!mailReady) return void res.status(503).json({ error: 'Email isn’t set up on the server yet. Add the SMTP settings to .env and restart.' });
  const message = await MessageModel.findById(req.params.id);
  if (!message) return void res.status(404).json({ error: 'This message no longer exists.' });
  const site = await getSiteDoc();
  const { name, email } = (site.published as any).profile;
  const quoted = message.message.split('\n').map((l) => `> ${l}`).join('\n');
  try {
    await sendMail({
      to: message.email,
      replyTo: site.notifyEmail || email,
      fromName: name,
      subject: /^re:/i.test(message.subject ?? '') ? message.subject! : `Re: ${message.subject}`,
      text: `${body}\n\n${message.name} wrote:\n${quoted}\n`,
    });
  } catch (err) {
    console.error('Reply failed:', (err as Error).message);
    return void res.status(502).json({ error: 'The mail server refused the reply. Check the SMTP settings, then send it again.' });
  }
  message.replies.push({ body, sentAt: new Date() });
  message.read = true;
  await message.save();
  res.json(message.toObject());
});

