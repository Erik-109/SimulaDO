import { onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { getActor, ok, toHttpsError } from "../../../platform/http";
import { contenedor } from "../../../platform/di";
import type { Modulo, Pregunta } from "../domain/examen";

const service = contenedor.examenService;
const OPTS = {};

const urlOpcional = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((val) => {
    if (!val || val.trim() === "") return null;
    let url = val.trim();
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    return url;
  });

const crearSchema = z.object({
  nombre: z.string().min(1),
  descripcion: z.string().default(""),
  fechaApertura: z.string().datetime(),
  duracionMinutos: z.number().int().positive(),
  modalidadPuntaje: z.enum(["examen", "modulo"]),
  constanteExamen: z.number().positive().nullable().optional().default(null),
  numIntentos: z.number().int().min(1).default(1),
  urlExamen: urlOpcional,
  urlSolucionario: urlOpcional,
});

const actualizarSchema = crearSchema.partial().extend({
  examenId: z.string().min(1),
  estado: z.enum(["borrador", "terminado", "publicado"]).optional(),
});

const listarSchema = z.object({
  estado: z.enum(["borrador", "terminado", "publicado"]).optional(),
  texto: z.string().optional(),
  incluirEliminados: z.boolean().optional().default(false),
  pageSize: z.number().int().min(1).max(100).default(20),
  cursor: z.string().nullable().optional().default(null),
});

const idSchema = z.object({ examenId: z.string().min(1) });
const estadoSchema = z.object({ examenId: z.string().min(1), estado: z.enum(["borrador", "terminado", "publicado"]) });
const duplicarSchema = z.object({ examenId: z.string().min(1), nombre: z.string().optional() });

const alternativaSchema = z.object({
  id: z.string(),
  texto: z.string().min(1),
  esCorrecta: z.boolean(),
});
const preguntaSchema = z.object({
  id: z.string(),
  moduloId: z.string().min(1),
  orden: z.number().int().min(0).default(0),
  enunciado: z.string().min(1),
  imagenes: z.array(z.string()).default([]),
  alternativas: z.array(alternativaSchema).min(2),
});
const moduloSchema = z.object({
  id: z.string().default(""),
  nombre: z.string().min(1),
  orden: z.number().int().min(0).default(0),
  constante: z.number().nullable().optional().default(null),
});
const modulosGuardarSchema = z.object({
  examenId: z.string().min(1),
  modulos: z.array(moduloSchema),
});

function serializeExamen(examen: { toPrimitives: () => import("../domain/examen").ExamenProps }) {
  const p = examen.toPrimitives();
  return {
    ...p,
    fechaApertura: p.fechaApertura instanceof Date ? p.fechaApertura.toISOString() : new Date(p.fechaApertura).toISOString(),
  };
}

export const examenesCrear = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const input = crearSchema.parse(req.data);
    const examen = await service.crear(actor, { ...input, fechaApertura: new Date(input.fechaApertura) });
    return ok(serializeExamen(examen));
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const examenesListar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const filtro = listarSchema.parse(req.data ?? {});
    const pagina = await service.listar(actor, filtro);
    return ok({ items: pagina.items.map((x) => serializeExamen(x)), nextCursor: pagina.nextCursor });
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const examenesObtener = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId } = idSchema.parse(req.data);
    const examen = await service.obtener(actor, examenId);
    const preguntas = await service.listarPreguntas(actor, examenId);
    return ok({ ...serializeExamen(examen), preguntas });
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const examenesActualizar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId, fechaApertura, ...rest } = actualizarSchema.parse(req.data);
    const examen = await service.actualizar(actor, examenId, {
      ...rest,
      ...(fechaApertura ? { fechaApertura: new Date(fechaApertura) } : {}),
    });
    return ok(serializeExamen(examen));
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const examenesCambiarEstado = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId, estado } = estadoSchema.parse(req.data);
    const examen = await service.cambiarEstado(actor, examenId, estado);
    return ok(serializeExamen(examen));
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const examenesDuplicar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId, nombre } = duplicarSchema.parse(req.data);
    const examen = await service.duplicar(actor, examenId, nombre);
    return ok(examen.toPrimitives());
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const examenesEliminar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId } = idSchema.parse(req.data);
    await service.eliminar(actor, examenId);
    return ok({ examenId });
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const examenesRestaurar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId } = idSchema.parse(req.data);
    const examen = await service.restaurar(actor, examenId);
    return ok(examen.toPrimitives());
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const modulosGuardar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId, modulos } = modulosGuardarSchema.parse(req.data);
    const examen = await service.guardarModulos(actor, examenId, modulos as Modulo[]);
    return ok(examen.toPrimitives());
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const preguntasGuardar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId, pregunta } = z
      .object({ examenId: z.string().min(1), pregunta: preguntaSchema })
      .parse(req.data);
    await service.guardarPregunta(actor, examenId, pregunta as Pregunta);
    return ok({ examenId, preguntaId: pregunta.id });
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const preguntasEliminar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { examenId, preguntaId } = z
      .object({ examenId: z.string().min(1), preguntaId: z.string().min(1) })
      .parse(req.data);
    await service.eliminarPregunta(actor, examenId, preguntaId);
    return ok({ examenId, preguntaId });
  } catch (e) {
    throw toHttpsError(e);
  }
});
