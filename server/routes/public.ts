import { createHmac, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { contactSchema, fieldErrors, type Site } from '../../shared/schema.ts';
import { currentUser } from '../auth.ts';
import { getSiteDoc, publicData } from '../content.ts';
import { env } from '../env.ts';
import { sendFile } from '../files.ts';
import { limiter } from '../limit.ts';
import { mailReady, sendMail } from '../mail.ts';
import { MessageModel } from '../models.ts';

export const publicRoutes = Router();

publicRoutes.get('/api/site', async (req, res) => {
  const preview = req.query.preview === '1' && Boolean(await currentUser(req));
  res.setHeader('Cache-Control', 'no-cache');
  res.json(await publicData(preview));
});

const sign = (t: string) => createHmac('sha256', env.secret).update(`form:${t}`).digest('hex');

/** The form asks for this when it's first used. A message sent faster than a person can type is refused. */
publicRoutes.get('/api/contact/token', (_req, res) => {
  const t = String(Date.now());
  res.setHeader('Cache-Control', 'no-store');
  res.json({ token: `${t}.${sign(t)}` });
});

function tokenAge(token: unknown) {
  if (typeof token !== 'string') return null;
  const [t, mac = ''] = token.split('.');
  const good = Buffer.from(sign(t));
  const given = Buffer.from(mac);
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null;
  return Date.now() - Number(t);
}

const limit = limiter('contact', {
  windowMs: 60 * 60_000,
  limit: 5,
  skipFailedRequests: true,
  message: { error: 'You have sent several messages already. Try again in an hour, or email me directly.' },
});

publicRoutes.post('/api/contact', limit, async (req, res) => {
  const { website, token, ...input } = (req.body ?? {}) as Record<string, unknown>;
  const doc = await getSiteDoc();
  const site = doc.published as Site;
  const success = { ok: true, message: site.contact.success };

  // Hidden field: people never see it, bots fill it in. Answer normally so they learn nothing.
  if (website) return void res.json(success);

  const age = tokenAge(token);
  if (age === null || age > 24 * 3600_000) {
    return void res.status(400).json({ error: 'This form has been open too long. Send it once more.', code: 'token' });
  }
  if (age < 3000) return void res.status(400).json({ error: 'That was very quick. Wait a few seconds and send it again.' });

  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return void res.status(422).json({ error: 'Check the highlighted fields.', fields: fieldErrors(parsed.error) });
  }
  const m = parsed.data;
  if ((m.message.match(/https?:\/\//gi) ?? []).length > 4) {
    return void res.status(422).json({ error: 'Check the highlighted fields.', fields: { message: 'Use four links at most' } });
  }

  const saved = await MessageModel.create(m);

  // The message is already safe in the database, so a mail problem never loses it.
  // This runs before the answer because Vercel may pause the server right after it.
  const to = doc.notifyEmail || site.profile.email;
  if (mailReady && to) {
    const details = [`Name: ${m.name}`, `Email: ${m.email}`, m.phone && `Phone: ${m.phone}`, m.budget && `Budget: ${m.budget}`].filter(Boolean);
    await sendMail({
      to,
      replyTo: m.email,
      fromName: `${site.profile.name} website`,
      subject: `New message: ${m.subject}`,
      text: `${details.join('\n')}\n\n${m.message}\n`,
    })
      .then(() => MessageModel.updateOne({ _id: saved._id }, { notified: true }))
      .catch((err) => console.error('Notification email failed:', err.message));
  }
  res.json(success);
});

/** One permanent address for the résumé, whichever file is current. */
publicRoutes.get('/resume', async (req, res) => {
  const resume = ((await getSiteDoc()).published as Site).profile.resume;
  if (!resume) return void res.status(404).type('text').send('No résumé has been published yet.');
  res.setHeader('Cache-Control', 'no-cache');
  const sent = await sendFile(req, res, resume.url.split('/').pop()!, resume.filename || 'resume.pdf');
  if (!sent) res.status(404).type('text').send('The résumé file is missing. Upload it again in the admin.');
});
