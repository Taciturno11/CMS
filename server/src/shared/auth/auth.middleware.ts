import type { NextFunction, Request, Response } from "express";
import type { AuthRole } from "../../modules/auth/auth.types";
import { verifyAuthToken } from "./jwt";

function unauthorized(message = "No autorizado.") {
  const error = new Error(message) as Error & { status: number };
  error.status = 401;
  return error;
}

function forbidden(message = "Permisos insuficientes.") {
  const error = new Error(message) as Error & { status: number };
  error.status = 403;
  return error;
}

function readBearerToken(req: Request) {
  const authorization = req.header("authorization");
  return authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readBearerToken(req);

  if (!token) {
    next(unauthorized("Token no proporcionado."));
    return;
  }

  try {
    req.authUser = verifyAuthToken(token);
    next();
  } catch {
    next(unauthorized("Token invalido o expirado."));
  }
}

export function requireAnyRole(roles: AuthRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.authUser) {
      next(unauthorized("No autorizado."));
      return;
    }

    if (!roles.includes(req.authUser.role)) {
      next(forbidden());
      return;
    }

    next();
  };
}

export function requireRole(role: AuthRole) {
  return requireAnyRole([role]);
}

export const authMiddleware = requireAuth;
