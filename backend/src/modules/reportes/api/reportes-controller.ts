import { onRequest, type Request } from "firebase-functions/v2/https";
import type { Response } from "express";
import { auth } from "../../../platform/firebase";
import { DomainError } from "../../../shared/kernel/domain/errors";
import type { Actor, FormatoExport, Rol } from "../../../shared/kernel/domain/types";
import { contenedor } from "../../../platform/di";
import { logger } from "../../../platform/logger";
const HTTP_OPTS = { cors: true };
const PDF_OPTS = { cors: true, memory: "512MiB" as const, timeoutSeconds: 60 };
async function verificarActor(req: Request): Promise<Actor> {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw DomainError.unauthorized("Falta el token de autenticación");
  const decoded = await auth.verifyIdToken(token);
  const rol = decoded.rol as Rol | undefined;
  const usuarioId = decoded.usuarioId as string | undefined;
  if (!rol || !usuarioId) throw DomainError.forbidden("La sesión no tiene rol asignado");
  return { uid: decoded.uid, usuarioId, rol };
}

function str(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return undefined;
}

function formatoDe(value: unknown): FormatoExport {
  return str(value) === "xlsx" ? "xlsx" : "pdf";
}

function statusDe(error: unknown): number {
  if (error instanceof DomainError) {
    if (error.code === "UNAUTHORIZED") return 401;
    if (error.code === "FORBIDDEN") return 403;
    if (error.code === "NOT_FOUND") return 404;
    if (error.code === "VALIDATION") return 400;
  }
  return 500;
}

function enviar(res: Response, archivo: { filename: string; mimeType: string; buffer: Buffer }): void {
  res.setHeader("Content-Type", archivo.mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${archivo.filename}"`);
  res.setHeader("Content-Length", String(archivo.buffer.length));
  res.status(200).send(archivo.buffer);
}

export const reportesDocentes = onRequest(HTTP_OPTS, async (req, res) => {
  try {
    const actor = await verificarActor(req);
    const archivo = await contenedor.reporteDocentes.ejecutar(actor, formatoDe(req.query.formato), str(req.query.examenId));
    enviar(res, archivo);
  } catch (e) {
    res.status(statusDe(e)).json({ error: e instanceof Error ? e.message : "Error interno" });
  }
});

export const reportesRanking = onRequest(HTTP_OPTS, async (req, res) => {
  try {
    const actor = await verificarActor(req);
    const examenId = str(req.query.examenId);
    if (!examenId) throw DomainError.validation("Falta el parámetro examenId");
    try {
      const cerrados = await contenedor.cerrarIntentosVencidos.delExamen(examenId);
      if (cerrados > 0) await contenedor.proyectarRanking.ejecutar(examenId);
    } catch (e) {
      logger.error("reportesRanking.cierreVencidos", { error: e instanceof Error ? e.message : String(e) });
    }
    const archivo = await contenedor.reporteRanking.ejecutar(actor, examenId, formatoDe(req.query.formato));
    enviar(res, archivo);
  } catch (e) {
    res.status(statusDe(e)).json({ error: e instanceof Error ? e.message : "Error interno" });
  }
});

export const reportesExamenPdf = onRequest(PDF_OPTS, async (req, res) => {
  try {
    const actor = await verificarActor(req);
    const examenId = str(req.query.examenId);
    if (!examenId) throw DomainError.validation("Falta el parámetro examenId");
    const tipo = str(req.query.tipo) || str(req.query.modo) || "solucionario";
    const archivo = await contenedor.reporteExamenPdf.ejecutar(actor, examenId, tipo);
    enviar(res, archivo);
  } catch (e) {
    res.status(statusDe(e)).json({ error: e instanceof Error ? e.message : "Error interno" });
  }
});
