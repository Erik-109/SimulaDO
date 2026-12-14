import { onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { getActor, ok, toHttpsError } from "../../../platform/http";
import { contenedor } from "../../../platform/di";
import { logger } from "../../../platform/logger";

const service = contenedor.asignacionService;
const OPTS = {};

const porDocenteSchema = z.object({ usuarioId: z.string().min(1) });
const asignarSchema = z.object({ usuarioId: z.string().min(1), examenId: z.string().min(1) });
const masivoSchema = z.object({
  usuarioIds: z.array(z.string().min(1)).min(1),
  examenIds: z.array(z.string().min(1)).min(1),
});

export const asignacionesListarPorDocente = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioId } = porDocenteSchema.parse(req.data);
    if (actor.rol === "admin" || actor.usuarioId === usuarioId) {
      try {
        await contenedor.cerrarIntentosVencidos.delUsuario(usuarioId);
      } catch (e) {
        logger.error("asignacionesListarPorDocente.cierreVencidos", { error: e instanceof Error ? e.message : String(e) });
      }
    }
    return ok(await service.listarPorDocente(actor, usuarioId));
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const asignacionesAsignar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioId, examenId } = asignarSchema.parse(req.data);
    return ok(await service.asignar(actor, usuarioId, examenId));
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const asignacionesAsignarMasivo = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioIds, examenIds } = masivoSchema.parse(req.data);
    return ok(await service.asignarMasivo(actor, usuarioIds, examenIds));
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const asignacionesRetirar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioId, examenId } = asignarSchema.parse(req.data);
    await service.retirar(actor, usuarioId, examenId);
    return ok({ usuarioId, examenId });
  } catch (e) {
    throw toHttpsError(e);
  }
});

const rehabilitarSchema = z.object({
  usuarioId: z.string().min(1),
  examenId: z.string().min(1),
  minutos: z.number().int().positive().optional(),
});

export const asignacionesRehabilitarExamen = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioId, examenId, minutos } = rehabilitarSchema.parse(req.data);
    return ok(await contenedor.rehabilitarIntento.ejecutar(actor, usuarioId, examenId, minutos));
  } catch (e) {
    throw toHttpsError(e);
  }
});
