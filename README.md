# Abhishek Thakur, portfolio

A portfolio site with its own admin panel. React and TypeScript in front, Express and MongoDB behind, one Node process in production.

## Run it on your computer

You need Node 22 or newer, and MongoDB (local, or a free Atlas cluster).

1. `npm install`
2. Copy `.env.example` to `.env`. Set `NODE_ENV=development`, `MONGODB_URI` and `APP_SECRET`.
3. `npm run admin:create` and choose your email and password.
4. `npm run dev`, then open http://localhost:5173. The admin is at http://localhost:5173/admin.

The first start fills the empty database with the content in `shared/seed.ts`. After that, edit everything in the admin.

## Put it online

It fits any host that runs Node: a VPS, or Hostinger's Node.js web app with the Express preset.

1. Install and build: `npm install --include=dev && npm run build`
2. Start: `npm start` (the entry file is `dist/server.js`)
3. Set the variables from `.env.example` in the host's settings.

Things to get right:

- **`APP_SECRET`** must be set. Use the output of `openssl rand -hex 32`.
- **HTTPS** is required. The login cookie is only sent over a secure connection in production.
- **`UPLOAD_DIR`** must be a folder that survives a redeploy, outside the project folder. Back it up along with the database.
- **`TRUST_PROXY=1`** if Nginx or the host's proxy sits in front, which is usual.
- **Nginx** should pass the real host name: `proxy_set_header Host $host;` and `proxy_set_header X-Forwarded-Proto $scheme;`.
- **First admin without a terminal:** set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, start once, then remove both.
- **Upload size:** the app accepts files up to 120 MB. Nginx allows 1 MB by default, so raise `client_max_body_size`.

### Email

Notifications and inbox replies use any SMTP account. For Gmail, turn on 2-step verification, create an app password, and use `smtp.gmail.com` with port 465. Until this is set, messages are still saved in the inbox.

## How drafts work

Every page has a draft and a published copy. **Save draft** changes only the draft, **Preview** opens it for you alone, and **Publish** makes it live. Project order, the notification address, and unpublishing or deleting a project take effect at once.

## Where things are

| Folder | What it holds |
| --- | --- |
| `shared/schema.ts` | The shape and rules of all content, used by both sides |
| `server/` | API, login, uploads, email, page metadata |
| `client/src/sections`, `pages` | The public site |
| `client/src/lib/motion.ts` | All scroll animation, switched on with `data-` attributes |
| `client/src/gl/stage.ts` | Image distortion: one WebGL context shared by every image |
| `client/src/gl/smear.ts` | The ink effect in the Play section |
| `client/src/admin/forms.ts` | The admin forms, described as data |

To add a content field: add it to `schema.ts` and `seed.ts`, add one line to `forms.ts`, and use it in a section.
Content already in the database won't have a new field, so give it a default in the schema.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Site and API with live reload |
| `npm run build` and `npm start` | Production |
| `npm test` | End-to-end checks of the server (needs MongoDB, uses a separate database) |
| `npm run typecheck` | TypeScript check |
| `npm run admin:create` | Create an admin, or reset a password |
| `npm run build:demo` | Static copy of the public site with sample content |
