/** End-to-end checks. Needs MongoDB; uses its own throwaway database, uploads folder and mail server. */
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { SMTPServer } from 'smtp-server';

const inbox: string[] = [];
const smtp = new SMTPServer({ authOptional: true, disabledCommands: ['STARTTLS', 'AUTH'], onData: (s, _, cb) => { let d = ''; s.on('data', (c) => (d += c)).on('end', () => { inbox.push(d); cb(); }); } });
await new Promise<void>((r) => smtp.listen(0, '127.0.0.1', r));

const base = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017';
Object.assign(process.env, {
  NODE_ENV: 'test',
  MONGODB_URI: `${base}/portfolio_test_${process.pid}`,
  UPLOAD_DIR: mkdtempSync(path.join(tmpdir(), 'pf-')),
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'correct horse battery',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: String((smtp.server.address() as AddressInfo).port),
  SMTP_USER: '',
  SMTP_PASS: '',
  MAIL_FROM: 'site@example.com',
  TRUST_PROXY: '1',
});
const { createApp } = await import('./app.ts');
const { connect, prepare } = await import('./start.ts');

let url = '';
let cookie = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;
const H = { 'X-Requested-With': 'portfolio', 'Content-Type': 'application/json' };
const call = async (p: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(url + p, { method, headers: { ...H, cookie, ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* page */ }
  return { status: res.status, json, text, headers: res.headers };
};
const send = (file: Buffer, name: string, kind = 'media') => {
  const f = new FormData();
  f.append('file', new Blob([new Uint8Array(file)]), name);
  return fetch(`${url}/api/admin/media?kind=${kind}`, { method: 'POST', headers: { 'X-Requested-With': 'portfolio', cookie }, body: f }).then(async (r) => ({ status: r.status, json: await r.json() }));
};

before(async () => {
  await connect();
  await prepare();
  server = createApp().listen(0);
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.close();
  server.closeAllConnections();
  smtp.close(() => {});
});

test('admin routes are closed without a login', async () => {
  for (const [p, m] of [['/overview', 'GET'], ['/site', 'PUT'], ['/projects', 'GET'], ['/messages', 'GET'], ['/media', 'POST'], ['/password', 'POST']]) {
    assert.equal((await call(`/api/admin${p}`, m, m === 'GET' ? undefined : {})).status, 401, p);
  }
});

test('login checks the password and sets a protected cookie', async () => {
  assert.equal((await call('/api/admin/login', 'POST', { email: 'owner@example.com', password: 'wrong' })).status, 401);
  assert.equal((await call('/api/admin/login', 'POST', { email: { $gt: '' }, password: { $gt: '' } })).status, 401);
  const ok = await call('/api/admin/login', 'POST', { email: 'Owner@example.com', password: 'correct horse battery' });
  assert.equal(ok.status, 200);
  const set = ok.headers.get('set-cookie')!;
  assert.match(set, /HttpOnly/i);
  assert.match(set, /SameSite=Strict/i);
  cookie = set.split(';')[0];
  assert.equal((await call('/api/admin/me')).json.email, 'owner@example.com');
});

test('writes from another website are refused', async () => {
  assert.equal((await call('/api/admin/logout', 'POST', {}, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('/api/admin/logout', 'POST', {}, { 'X-Requested-With': '' })).status, 403);
  assert.equal((await call('/api/admin/logout', 'POST', {}, { 'sec-fetch-site': 'cross-site' })).status, 403);
});

test('a draft stays private until it is published', async () => {
  const { draft } = (await call('/api/admin/site')).json;
  draft.hero.intro = 'A new introduction';
  assert.equal((await call('/api/admin/site', 'PUT', { data: draft })).json.changed, true);
  assert.notEqual((await call('/api/site')).json.site.hero.intro, 'A new introduction');
  assert.equal((await call('/api/site?preview=1')).json.site.hero.intro, 'A new introduction');
  assert.notEqual((await call('/api/site?preview=1', 'GET', undefined, { cookie: '' })).json.site.hero.intro, 'A new introduction');
  assert.equal((await call('/api/admin/site', 'PUT', { data: draft, publish: true })).json.changed, false);
  assert.equal((await call('/api/site')).json.site.hero.intro, 'A new introduction');
});

test('content is validated on the server', async () => {
  const { draft } = (await call('/api/admin/site')).json;
  draft.profile.email = 'nope';
  draft.socials[0].url = 'javascript:alert(1)';
  const r = await call('/api/admin/site', 'PUT', { data: draft, publish: true });
  assert.equal(r.status, 422);
  assert.ok(r.json.fields['profile.email']);
  assert.ok(r.json.fields['socials.0.url']);
});

test('a hidden phone number never leaves the server', async () => {
  const { draft } = (await call('/api/admin/site')).json;
  draft.profile.showPhone = false;
  await call('/api/admin/site', 'PUT', { data: draft, publish: true });
  assert.equal((await call('/api/site')).text.includes(draft.profile.phone), false);
});

test('projects: create, unique address, reorder, unpublish, delete', async () => {
  const list = (await call('/api/admin/projects')).json;
  const data = { ...list[0].draft, title: 'New one', slug: 'new-one' };
  const made = await call('/api/admin/projects', 'POST', { data });
  assert.equal(made.status, 201);
  const slugs = async () => (await call('/api/site')).json.projects.map((p: any) => p.slug);
  assert.equal((await slugs()).includes('new-one'), false);
  assert.ok((await call('/api/admin/projects', 'POST', { data })).json.fields.slug);
  await call(`/api/admin/projects/${made.json.id}`, 'PUT', { data, publish: true });
  await call('/api/admin/projects/order', 'PUT', { ids: [made.json.id, ...list.map((p: any) => p.id)] });
  assert.equal((await slugs())[0], 'new-one');
  await call(`/api/admin/projects/${made.json.id}/unpublish`, 'POST');
  assert.equal((await slugs()).includes('new-one'), false);
  await call(`/api/admin/projects/${made.json.id}`, 'DELETE');
  assert.equal((await call('/api/admin/projects')).json.length, list.length);
  assert.equal((await call('/api/admin/projects/not-an-id')).status, 404);
});

test('uploads are resized, checked by content, and protected while in use', async () => {
  const png = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#e4551f' } }).png().toBuffer();
  const up = await send(png, 'photo.png');
  assert.equal(up.status, 201);
  assert.equal(up.json.width, 2200);
  const img = await fetch(url + up.json.url);
  assert.equal(img.headers.get('content-type'), 'image/webp');
  assert.equal((await send(Buffer.from('<svg onload="alert(1)">'), 'x.png')).status, 422);
  assert.equal((await send(png, 'cv.pdf', 'pdf')).status, 422);

  const { draft } = (await call('/api/admin/site')).json;
  draft.hero.portrait = { url: up.json.url, type: 'image', alt: '' };
  await call('/api/admin/site', 'PUT', { data: draft });
  assert.equal((await call(`/api/admin/media/${up.json._id}`, 'DELETE')).status, 409);
  await call('/api/admin/site/discard', 'POST');
  assert.equal((await call(`/api/admin/media/${up.json._id}`, 'DELETE')).status, 200);
  assert.equal((await fetch(url + up.json.url)).status, 404);
});

test('the résumé link serves the published PDF and follows replacements', async () => {
  assert.equal((await call('/resume')).status, 404);
  for (const mark of ['first', 'second']) {
    const up = await send(Buffer.from(`%PDF-1.4 ${mark}`), 'Abhishek résumé.pdf', 'pdf');
    const { draft } = (await call('/api/admin/site')).json;
    draft.profile.resume = { url: up.json.url, filename: up.json.name, updatedAt: new Date().toISOString() };
    await call('/api/admin/site', 'PUT', { data: draft, publish: true });
    const got = await call('/resume');
    assert.match(got.text, new RegExp(mark));
    assert.match(got.headers.get('content-disposition')!, /^attachment/);
  }
});

const message = { name: 'Asha Verma', email: 'asha@example.com', phone: '', subject: 'A shop', budget: 'Not sure yet', message: 'I need a shop for handmade lamps.' };

test('contact form: validates, stops bots, stores and notifies', async () => {
  const post = (extra: object, ip = '10.0.0.1') => call('/api/contact', 'POST', { ...message, ...extra }, { cookie: '', 'x-forwarded-for': ip });
  const { token } = (await call('/api/contact/token')).json;
  const count = async () => (await call('/api/admin/messages')).json.items.length;

  assert.equal((await post({})).status, 400, 'no token');
  assert.equal((await post({ token })).status, 400, 'too fast');
  assert.equal((await post({ token, website: 'spam' })).status, 200, 'bots get no hint');
  assert.equal(await count(), 0);
  await wait(3100);
  const bad = await post({ token, email: 'x', message: 'hi' });
  assert.equal(bad.status, 422);
  assert.deepEqual(Object.keys(bad.json.fields).sort(), ['email', 'message']);

  assert.equal((await post({ token, subject: 'Hello\r\nBcc: victim@example.com' })).status, 200);
  assert.equal(await count(), 1);
  await wait(400);
  assert.equal(inbox.length, 1);
  assert.match(inbox[0], /Reply-To: asha@example\.com/);
  assert.doesNotMatch(inbox[0], /^Bcc:/m);

  let last = 0;
  for (let i = 0; i < 6; i++) last = (await post({ token }, '10.0.0.9')).status;
  assert.equal(last, 429, 'rate limit');
});

test('inbox: read, reply by email, archive, delete', async () => {
  const [m] = (await call('/api/admin/messages')).json.items;
  assert.equal((await call(`/api/admin/messages/${m._id}`, 'PATCH', { read: true })).json.read, true);
  const r = await call(`/api/admin/messages/${m._id}/reply`, 'POST', { body: 'Happy to help.' });
  assert.equal(r.json.replies.length, 1);
  const mail = inbox.find((t) => /^To: asha@example\.com/m.test(t));
  assert.match(mail!, /Happy to help/);
  await call(`/api/admin/messages/${m._id}`, 'PATCH', { archived: true });
  assert.ok((await call('/api/admin/messages?archived=1')).json.items.some((x: any) => x._id === m._id));
  await call(`/api/admin/messages/${m._id}`, 'DELETE');
  assert.equal((await call('/api/admin/messages?archived=1')).json.items.length, 0);
});

test('changing the password ends other sessions', async () => {
  assert.equal((await call('/api/admin/password', 'POST', { current: 'nope', next: 'another long password' })).status, 422);
  const old = cookie;
  const r = await call('/api/admin/password', 'POST', { current: 'correct horse battery', next: 'another long password' });
  cookie = r.headers.get('set-cookie')!.split(';')[0];
  assert.equal((await call('/api/admin/overview')).status, 200);
  assert.equal((await call('/api/admin/overview', 'GET', undefined, { cookie: old })).status, 401);
  await call('/api/admin/logout', 'POST');
  assert.equal((await call('/api/admin/overview')).status, 401);
});

test('repeated wrong passwords are locked out', async () => {
  let last = 0;
  for (let i = 0; i < 10; i++) last = (await call('/api/admin/login', 'POST', { email: 'owner@example.com', password: 'x' }, { 'x-forwarded-for': '10.9.9.9' })).status;
  assert.equal(last, 429);
});

test('pages carry their own metadata and safe embedded content', async () => {
  const { renderPage } = await import('./seo.ts');
  const { publicData } = await import('./content.ts');
  const data = await publicData();
  data.projects[0].tagline = '</script><script>alert(1)</script>"';
  const tpl = '<head><title>x</title></head><body><!--data--></body>';
  const page = renderPage(tpl, data, `/work/${data.projects[0].slug}`, 'https://example.com');
  assert.equal(page.status, 200);
  assert.ok(page.html.includes(`<link rel="canonical" href="https://example.com/work/${data.projects[0].slug}">`));
  assert.equal(page.html.includes('<script>alert'), false);
  assert.equal(renderPage(tpl, data, '/work/none', 'https://example.com').status, 404);
  assert.match((await call('/sitemap.xml')).text, /<urlset/);
  assert.match((await call('/robots.txt')).text, /Disallow: \/admin/);
});
