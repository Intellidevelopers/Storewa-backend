import nodemailer from "nodemailer";
import { env } from "../../config/env.js";

// Create a transporter only if SMTP config is present
let transporter: nodemailer.Transporter | null = null;

if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465, // true for 465, false for other ports (like 587)
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASSWORD,
    },
    tls: {
      rejectUnauthorized: false
    }
  });
}

interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Sends an email using SMTP if configured.
 * Otherwise, logs to console in development.
 */
export async function sendEmail({ to, subject, text, html }: SendMailOptions): Promise<boolean> {
  if (!transporter) {
    console.warn("Mailer warning: SMTP is not configured. Email content below:");
    console.warn(`To: ${to}`);
    console.warn(`Subject: ${subject}`);
    console.warn(`Text: ${text}`);
    return false;
  }

  try {
    await transporter.sendMail({
      from: env.SMTP_FROM || `"Storewa" <noreply@storewa.app>`,
      to,
      subject,
      text,
      html: html || text.replace(/\n/g, "<br>"),
    });
    return true;
  } catch (error) {
    console.error("Mailer error: Failed to send email via SMTP:", error);
    return false;
  }
}
