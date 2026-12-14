import { HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { DomainError, type DomainErrorCode } from "../shared/kernel/domain/errors";
import type { Actor, Rol } from "../shared/kernel/domain/types";

/** Extrae el actor autenticado desde las custom claims de Firebase Auth. */
export function getActor(req: CallableRequest): Actor {
  if (!req.auth) throw new HttpsError("unauthenticated", "No autenticado");
  const claims = req.auth.token as { rol?: Rol; usuarioId?: string };
  if (!claims.rol || !claims.usuarioId) {
    throw new HttpsError("permission-denied", "La sesión no tiene rol asignado");
  }
  return { uid: req.auth.uid, usuarioId: claims.usuarioId, rol: claims.rol };
}

const CODE_MAP: Record<DomainErrorCode, "unauthenticated" | "permission-denied" | "invalid-argument" | "not-found" | "failed-precondition" | "already-exists" | "internal"> = {
  UNAUTHORIZED: "unauthenticated",
  FORBIDDEN: "permission-denied",
  VALIDATION: "invalid-argument",
  NOT_FOUND: "not-found",
  PRECONDITION: "failed-precondition",
  ALREADY_EXISTS: "already-exists",
  INTERNAL: "internal",
};

/** Traduce errores de dominio a HttpsError de Firebase Functions. */
export function toHttpsError(error: unknown): HttpsError {
  if (error instanceof HttpsError) return error;
  if (error instanceof DomainError) {
    return new HttpsError(CODE_MAP[error.code], error.message, error.details);
  }
  if (error instanceof z.ZodError) {
    return new HttpsError("invalid-argument", "Error de validación en parámetros", error.format());
  }
  const message = error instanceof Error ? error.message : "Error interno";
  return new HttpsError("internal", message);
}

export function ok<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
}
