import { onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { getActor, ok, toHttpsError } from "../../../platform/http";
import { contenedor } from "../../../platform/di";
import { logger } from "../../../platform/logger";

const service = contenedor.usuarioService;

const OPTS = {};

const celularRe = /^9\d{8}$/;

const crearSchema = z.object({
  nombres: z.string().min(1),
  apellidos: z.string().nullable().optional().default(null),
  dni: z.string().nullable().optional().default(null),
  celular: z.string().regex(celularRe),
  nivel: z.enum(["inicial", "primaria", "secundaria"]).nullable().optional().default(null),
  rol: z.enum(["admin", "docente"]),
  usuario: z.string().min(1),
  password: z.string().min(4),
});

const rolFilterSchema = z
  .union([z.enum(["admin", "docente"]), z.literal("todos"), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === "todos" || v === "" || v === null ? undefined : v));

const estadoFilterSchema = z
  .union([z.enum(["activo", "inactivo"]), z.literal("todos"), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === "todos" || v === "" || v === null ? undefined : v));

const listarSchema = z.object({
  rol: rolFilterSchema,
  estado: estadoFilterSchema,
  texto: z.string().nullable().optional().transform((v) => (v?.trim() ? v.trim() : undefined)),
  pageSize: z.coerce.number().int().min(1).max(1000).optional().default(10),
  cursor: z.string().nullable().optional().default(null),
  page: z.coerce.number().int().min(1).optional().default(1),
});

const actualizarSchema = z.object({
  usuarioId: z.string().min(1),
  nombres: z.string().min(1).optional(),
  apellidos: z.string().nullable().optional(),
  dni: z.string().nullable().optional(),
  nivel: z.enum(["inicial", "primaria", "secundaria"]).nullable().optional(),
  estado: z.enum(["activo", "inactivo"]).optional(),
  usuario: z.string().min(1).optional(),
  password: z.string().min(4).optional(),
});

const idSchema = z.object({ usuarioId: z.string().min(1) });
const estadoSchema = z.object({ usuarioId: z.string().min(1), estado: z.enum(["activo", "inactivo"]) });
const credencialesSchema = z
  .object({
    usuario: z.string().min(1).optional(),
    password: z.string().min(4).optional(),
  })
  .refine((v) => Boolean(v.usuario || v.password), { message: "Indica un nuevo usuario o contraseña" });

export const authMe = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const usuario = await service.perfil(actor);
    return ok({ ...usuario.toPrimitives(), rol: actor.rol });
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const authCambiarCredencialesAdmin = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const input = credencialesSchema.parse(req.data ?? {});
    const usuario = await service.cambiarCredenciales(actor, input);
    return ok(usuario.toPrimitives());
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const usuariosCrear = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const input = crearSchema.parse(req.data);
    const usuario = await service.crear(actor, { ...input, estado: "activo" } as never);
    return ok(usuario.toPrimitives());
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const usuariosListar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const filtro = listarSchema.parse(req.data ?? {});
    const pagina = await service.listar(actor, filtro);
    return ok({
      items: pagina.items.map((u) => u.toPrimitives()),
      nextCursor: pagina.nextCursor,
      total: pagina.total ?? pagina.items.length,
      page: pagina.page ?? filtro.page ?? 1,
      pageSize: pagina.pageSize ?? filtro.pageSize ?? 10,
      totalPages: pagina.totalPages ?? 1,
      stats: pagina.stats,
    });
  } catch (e) {
    logger.error("usuariosListar.error", {
      error: e instanceof Error ? e.message : String(e),
      stack: e instanceof Error ? e.stack : undefined,
      input: req.data,
    });
    throw toHttpsError(e);
  }
});

export const usuariosObtener = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioId } = idSchema.parse(req.data);
    const usuario = await service.obtener(actor, usuarioId);
    return ok(usuario.toPrimitives());
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const usuariosActualizar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioId, ...data } = actualizarSchema.parse(req.data);
    const usuario = await service.actualizar(actor, usuarioId, data);
    return ok(usuario.toPrimitives());
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const usuariosCambiarEstado = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioId, estado } = estadoSchema.parse(req.data);
    const usuario = await service.cambiarEstado(actor, usuarioId, estado);
    return ok(usuario.toPrimitives());
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const usuariosEliminar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioId } = idSchema.parse(req.data);
    await service.eliminar(actor, usuarioId);
    return ok({ usuarioId });
  } catch (e) {
    throw toHttpsError(e);
  }
});

export const usuariosRestaurar = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const { usuarioId } = idSchema.parse(req.data);
    const usuario = await service.restaurar(actor, usuarioId);
    return ok(usuario.toPrimitives());
  } catch (e) {
    throw toHttpsError(e);
  }
});
