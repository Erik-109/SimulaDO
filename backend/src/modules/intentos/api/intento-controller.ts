import { onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { getActor, ok, toHttpsError } from "../../../platform/http";
import { contenedor } from "../../../platform/di";
import { logger } from "../../../platform/logger";
import type { IntentoProps } from "../domain/intento";

const OPTS = {};

const examenIdSchema = z.object({ examenId: z.string().min(1) });
const intentoIdSchema = z.object({ intentoId: z.string().min(1) });
const guardarSchema = z.object({
  intentoId: z.string().min(1),
  preguntaId: z.string().min(1),
  alternativaId: z.string().min(1),
});
const finalizarSchema = z.object({
  intentoId: z.string().min(1),
  motivo: z.enum(["manual", "tiempo"]).optional().default("manual"),
});

export const intentosListarDocente = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    let intentosPrecargados: IntentoProps[] | undefined;
    try {
      const cierre = await contenedor.cerrarIntentosVencidos.delUsuario(actor.usuarioId);
      intentosPrecargados = cierre.intentos;
    } catch (e) {
      logger.error("intentosListarDocente.cierreVencidos", { error: e instanceof Error ? e.message : String(e) });
    }
    const panel = await contenedor.panelDocente.ejecutar(actor, intentosPrecargados);
    return ok({
      pendientes: panel.pendientes.map((p) => ({
        ...p,
        fechaApertura: p.fechaApertura.toISOString(),
      })),
      enProceso: panel.enProceso.map((p) => ({
        ...p,
        fechaInicio: p.fechaInicio.toISOString(),
        fechaFin: p.fechaFin ? p.fechaFin.toISOString() : null,
      })),
      finalizados: panel.finalizados.map((p) => ({
        ...p,
        fechaInicio: p.fechaInicio.toISOString(),
        fechaFin: p.fechaFin ? p.fechaFin.toISOString() : null,
      })),
    });
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const intentosIniciar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId } = examenIdSchema.parse(req.data);
    return ok(await contenedor.iniciarIntento.ejecutar(actor, examenId));
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const intentosObtenerEnProceso = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { intentoId } = intentoIdSchema.parse(req.data);
    return ok(await contenedor.obtenerEnProceso.ejecutar(actor, intentoId));
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const intentosGuardarRespuesta = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { intentoId, preguntaId, alternativaId } = guardarSchema.parse(req.data);
    await contenedor.guardarRespuesta.ejecutar(actor, intentoId, preguntaId, alternativaId);
    return ok({ intentoId, guardadoEn: new Date().toISOString() });
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const intentosFinalizar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { intentoId, motivo } = finalizarSchema.parse(req.data);
    return ok(await contenedor.finalizarIntento.ejecutar(actor, intentoId, motivo));
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const resultadosRevisar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { intentoId } = intentoIdSchema.parse(req.data);
    return ok(await contenedor.revisar.ejecutar(actor, intentoId));
  } catch (e) {
    throw toHttpsError(e);
  }
});
