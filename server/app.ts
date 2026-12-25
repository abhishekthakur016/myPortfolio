import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { currentUser, sameOrigin } from './auth.ts';
import { getSiteDoc, publicData } from './content.ts';
import { env } from './env.ts';
import type { Site } from '../shared/schema.ts';
import { adminRoutes } from './routes/admin.ts';
import { publicRoutes } from './routes/public.ts';
import { renderPage } from './seo.ts';
import { UploadError } from './uploads.ts';

export function createApp() {
  const app = express();
  app.set('trust proxy', env.trustProxy);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'"],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'self'"],
        },
      },
    }),
  );
  app.use(compression());

  app.use('/api', express.json({ limit: '1mb' }), sameOrigin);
  app.use('/api/admin', adminRoutes);
  app.use(publicRoutes);
  app.use('/api', (_req, res) => void res.status(404).json({ error: 'Not found.' }));

  app.use('/uploads', express.static(env.uploadDir, { immutable: true, maxAge: '1y', dotfiles: 'deny', index: false, fallthrough: false }));

  const originOf = (req: Request, site: Site) => (site.seo.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

  app.get('/robots.txt', async (req, res) => {
    const site = (await getSiteDoc()).published as Site;
    res.type('text').send(site.seo.noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nDisallow: /admin\n\nSitemap: ${originOf(req, site)}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', async (req, res) => {
    const { site, projects } = await publicData();
    const urls = ['/', '/work', ...projects.map((p) => `/work/${p.slug}`)].map((u) => `<url><loc>${encodeURI(originOf(req, site) + u)}</loc></url>`);
    res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
  });

  const indexFile = path.join(env.clientDir, 'index.html');
  if (existsSync(indexFile)) {
    const template = readFileSync(indexFile, 'utf8');
    app.use('/assets', express.static(path.join(env.clientDir, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(env.clientDir, { index: false, maxAge: '1h' }));
    app.get(/^\/admin(\/.*)?$/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('X-Robots-Tag', 'noindex');
      res.type('html').send(template);
    });
    app.get('/{*path}', async (req, res) => {
      const preview = req.query.preview === '1' && Boolean(await currentUser(req));
      const data = await publicData(preview);
      const { html, status } = renderPage(template, data, req.path, `${req.protocol}://${req.get('host')}`);
      res.setHeader('Cache-Control', preview ? 'no-store' : 'no-cache');
      res.status(status).type('html').send(html);
    });
  }

  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    if (err instanceof UploadError) return void res.status(422).json({ error: err.message });
    if (err instanceof multer.MulterError) {
      return void res.status(422).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Files can be up to 120 MB.' : 'The upload failed. Try again.' });
    }
    const status = Number(err.status) || 500;
    if (status >= 500) console.error(err);
    const message = status >= 500 ? 'Something broke on the server. Try again in a minute.' : 'That request could not be read.';
    if (req.path.startsWith('/api')) res.status(status).json({ error: message });
    else res.status(status).type('text').send(status === 404 ? 'Not found.' : message);
  });
  return app;
}
