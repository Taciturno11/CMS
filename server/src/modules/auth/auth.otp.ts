import { createHash, randomInt } from "node:crypto";
import { serverEnv } from "../../config/env";

function otpConfigError(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 500;
  return error;
}

function getOtpPepper() {
  if (!serverEnv.auth.otpPepper) {
    throw otpConfigError("AUTH_OTP_PEPPER no esta configurado.");
  }

  return serverEnv.auth.otpPepper;
}

export function getOtpTtlSeconds() {
  return Math.max(60, serverEnv.auth.otpTtlMinutes * 60);
}

export function getOtpResendCooldownSeconds() {
  return Math.max(0, serverEnv.auth.otpResendCooldownSeconds);
}

export function getOtpMaxAttempts() {
  return Math.max(1, serverEnv.auth.otpMaxAttempts);
}

export function generateOtpCode() {
  const length = Math.max(4, serverEnv.auth.otpLength);
  let code = "";

  for (let index = 0; index < length; index += 1) {
    code += String(randomInt(0, 10));
  }

  return code;
}

export function hashOtpCode(code: string) {
  return createHash("sha256")
    .update(`${code.trim()}:${getOtpPepper()}`)
    .digest("hex");
}

export function verifyOtpCode(code: string, codeHash: string) {
  return hashOtpCode(code) === codeHash;
}

export function buildOtpExpirationDate() {
  return new Date(Date.now() + getOtpTtlSeconds() * 1000);
}
