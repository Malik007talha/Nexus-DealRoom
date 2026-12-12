
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter;

function getTransporter() {
  if (!env.SMTP_USER || !env.SMTP_PASS || !env.EMAIL_FROM) {
    throw new Error('Email service is not configured. Check SMTP_USER, SMTP_PASS and EMAIL_FROM.');
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }

  return transporter;
}

export async function sendPasswordResetEmail(email, resetUrl) {
  const mailer = getTransporter();

  await mailer.sendMail({
    from: env.EMAIL_FROM,
    to: email,
    subject: 'Reset your Nexus Dealroom password',
    text: `We received a request to reset your password.

Open this link to choose a new password:
${resetUrl}

This link expires in 15 minutes. If you did not request this, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#1f2937">
        <h2>Reset your password</h2>
        <p>We received a request to reset your Nexus Dealroom password.</p>
        <p>
          <a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#5b4bdb;color:white;text-decoration:none;border-radius:8px">
            Reset Password
          </a>
        </p>
        <p>This link expires in <strong>15 minutes</strong>.</p>
        <p>If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });
}
