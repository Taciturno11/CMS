import nodemailer from "nodemailer";
import { serverEnv } from "../../config/env";
import { buildOtpEmailContent } from "./auth.templates";
import type { OtpPurpose } from "./auth.types";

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

  return nodemailer.createTransport({
    host: serverEnv.smtp.host,
    port: serverEnv.smtp.port,
    secure: serverEnv.smtp.secure,
    auth: {
      user: serverEnv.smtp.user,
      pass: serverEnv.smtp.pass,
    },
  });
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
