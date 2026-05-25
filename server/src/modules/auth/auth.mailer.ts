import nodemailer, { type Transporter } from "nodemailer";
import type SMTPPool from "nodemailer/lib/smtp-pool";
import { serverEnv } from "../../config/env";
import { buildOtpEmailContent } from "./auth.templates";
import type { OtpPurpose } from "./auth.types";

let smtpTransporter: Transporter<SMTPPool.SentMessageInfo, SMTPPool.Options> | null = null;

function smtpConfigError(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 500;
  return error;
}

function validateSmtpConfig() {
  if (!serverEnv.smtp.host || !serverEnv.smtp.user || !serverEnv.smtp.pass || !serverEnv.smtp.fromEmail) {
    throw smtpConfigError("La configuracion SMTP no esta completa.");
  }
}

function createTransporter() {
  validateSmtpConfig();

  if (smtpTransporter) {
    return smtpTransporter;
  }

  const options: SMTPPool.Options = {
    pool: true,
    maxConnections: 1,
    maxMessages: 100,
    dnsTimeout: 3_000,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 30_000,
    host: serverEnv.smtp.host,
    port: serverEnv.smtp.port,
    secure: serverEnv.smtp.secure,
    auth: {
      user: serverEnv.smtp.user,
      pass: serverEnv.smtp.pass,
    },
  };

  smtpTransporter = nodemailer.createTransport(options);

  return smtpTransporter;
}

export async function sendOtpEmail({
  to,
  code,
  purpose,
}: {
  to: string;
  code: string;
  purpose: OtpPurpose;
}) {
  const transporter = createTransporter();
  const content = buildOtpEmailContent({
    code,
    purpose,
    expiresInMinutes: Math.max(1, serverEnv.auth.otpTtlMinutes),
  });

  await transporter.sendMail({
    from: `"${serverEnv.smtp.fromName}" <${serverEnv.smtp.fromEmail}>`,
    to,
    subject: content.subject,
    text: content.text,
    html: content.html,
  });
}

export async function warmupSmtpTransporter() {
  const transporter = createTransporter();
  await transporter.verify();
}
