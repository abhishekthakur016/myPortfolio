import path from 'node:path';

try {
  process.loadEnvFile();
} catch {
  // No .env file: settings come from the host.
}

const e = process.env;
export const env = {
  vercel: Boolean(e.VERCEL),
  production: e.NODE_ENV === 'production',
  port: Number(e.PORT) || 3000,
  mongo: e.MONGODB_URI || 'mongodb://127.0.0.1:27017/portfolio',
  secret: e.APP_SECRET || '',
  adminEmail: e.ADMIN_EMAIL || '',
  adminPassword: e.ADMIN_PASSWORD || '',
  /** Only read, for files from before uploads moved into the database. */
  uploadDir: path.resolve(e.UPLOAD_DIR || './uploads'),
  clientDir: path.resolve('dist/client'),
  trustProxy: Number(e.TRUST_PROXY) || (e.VERCEL ? 1 : 0),
  /** Vercel refuses requests over 4.5 MB. */
  maxUploadMb: e.VERCEL ? 4 : 120,
  smtp: {
    host: e.SMTP_HOST || '',
    port: Number(e.SMTP_PORT) || 465,
    user: e.SMTP_USER || '',
    pass: e.SMTP_PASS || '',
    from: e.MAIL_FROM || e.SMTP_USER || '',
  },
};

if (!env.secret) {
  if (env.production) throw new Error('Set APP_SECRET to a long random string before starting in production.');
  env.secret = 'development-only-secret';
}
