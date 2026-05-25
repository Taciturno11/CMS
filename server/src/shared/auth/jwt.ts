import jwt, { type SignOptions } from "jsonwebtoken";
import { serverEnv } from "../../config/env";
import type { AuthTokenPayload } from "../../modules/auth/auth.types";

function authConfigError(message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = 500;
  return error;
}

function getJwtSecret() {
  if (!serverEnv.auth.jwtSecret) {
    throw authConfigError("JWT_SECRET no esta configurado.");
  }

  return serverEnv.auth.jwtSecret;
}

export function signAuthToken(payload: AuthTokenPayload) {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: serverEnv.auth.jwtExpiresIn as SignOptions["expiresIn"],
  });
}

export function verifyAuthToken(token: string) {
  return jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
}
