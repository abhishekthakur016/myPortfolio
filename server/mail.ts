import nodemailer from 'nodemailer';
import { env } from './env.ts';

const { smtp } = env;
export const mailReady = Boolean(smtp.host && smtp.from);

const transport = mailReady
  ? nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
      connectionTimeout: 10_000,
    })
  : null;

const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

/** Plain text only: nothing a visitor types is ever rendered as HTML in your mail client. */
export async function sendMail(mail: { to: string; subject: string; text: string; replyTo?: string; fromName: string }) {
  if (!transport) throw new Error('Email is not set up on the server.');
  await transport.sendMail({
    from: { name: oneLine(mail.fromName), address: smtp.from },
    to: mail.to,
    replyTo: mail.replyTo,
    subject: oneLine(mail.subject),
    text: mail.text,
  });
}
