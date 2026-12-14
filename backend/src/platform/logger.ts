import { logger as fbLogger } from "firebase-functions/v2";

/** Logging estructurado (Cloud Logging). */
export const logger = {
  info: (mensaje: string, datos?: Record<string, unknown>): void => fbLogger.info(mensaje, datos ?? {}),
  warn: (mensaje: string, datos?: Record<string, unknown>): void => fbLogger.warn(mensaje, datos ?? {}),
  error: (mensaje: string, datos?: Record<string, unknown>): void => fbLogger.error(mensaje, datos ?? {}),
};
