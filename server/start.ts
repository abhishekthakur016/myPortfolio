import mongoose from 'mongoose';
import { hashPassword } from './auth.ts';
import { ensureSeed } from './content.ts';
import { env } from './env.ts';
import { UserModel } from './models.ts';

export async function connect() {
  await mongoose.connect(env.mongo, { serverSelectionTimeoutMS: 8000, maxPoolSize: env.vercel ? 5 : 20 });
}

export async function prepare() {
  await ensureSeed();
  if (!(await UserModel.exists({}))) {
    if (env.adminEmail && env.adminPassword.length >= 12) {
      await UserModel.create({ email: env.adminEmail, passwordHash: await hashPassword(env.adminPassword) });
      console.log(`Admin created for ${env.adminEmail}. Remove ADMIN_EMAIL and ADMIN_PASSWORD from the settings now.`);
    } else {
      console.log('No admin exists yet. Run "npm run admin:create", or set ADMIN_EMAIL and ADMIN_PASSWORD (12 characters or more).');
    }
  }
}
