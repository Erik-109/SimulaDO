import { DomainError } from "../../../shared/kernel/domain/errors";
import type { Actor } from "../../../shared/kernel/domain/types";
import type { ExamenRepository } from "../../examenes/public";
import type { UsuarioRepository } from "../../usuarios/domain/usuario-repository";
import type {
  Asignacion,
  AsignacionDocenteDetalle,
  AsignacionRepository,
  DetalleOmisionAsignacion,
  ResultadoAsignarMasivo,
} from "../domain/asignacion";
import type { IntentoRepository } from "../../intentos/domain/intento-repository";

/** Casos de uso del contexto asignacion (solo exámenes publicados). */
export class AsignacionService {
  constructor(
    private readonly repo: AsignacionRepository,
    private readonly examenes: ExamenRepository,
    private readonly usuarios?: UsuarioRepository,
    private readonly intentos?: IntentoRepository,
  ) {}

  async listarPorDocente(actor: Actor, usuarioId: string): Promise<AsignacionDocenteDetalle[]> {
    this.requireAdmin(actor);
    const asignaciones = await this.repo.listarPorDocente(usuarioId);
    if (asignaciones.length === 0) return [];

    const ultimoPorExamen = new Map<
      string,
      {
        id: string;
        estado: string;
        puntaje: number;
        numeroIntento: number;
        fechaInicio: string | null;
        tiempoLimite: string | null;
        fechaFin: string | null;
      }
    >();

    if (this.intentos) {
      const intentos = await this.intentos.listarPorUsuario(usuarioId);
      for (const it of intentos) {
        const prev = ultimoPorExamen.get(it.examenId);
        if (!prev || it.numeroIntento > prev.numeroIntento) {
          ultimoPorExamen.set(it.examenId, {
            id: it.id,
            estado: it.estado,
            puntaje: it.puntaje,
            numeroIntento: it.numeroIntento,
            fechaInicio: it.fechaInicio ? it.fechaInicio.toISOString() : null,
            tiempoLimite: it.tiempoLimite ? it.tiempoLimite.toISOString() : null,
            fechaFin: it.fechaFin ? it.fechaFin.toISOString() : null,
          });
        }
      }
    }

    const examenIds = [...new Set(asignaciones.map((a) => a.examenId))];
    const examenesMap = new Map<
      string,
      { nombre: string; descripcion: string; duracionMinutos: number; numIntentos: number }
    >();

    await Promise.all(
      examenIds.map(async (eid) => {
        try {
          const ex = await this.examenes.findById(eid);
          if (ex) {
            const p = ex.toPrimitives();
            examenesMap.set(eid, {
              nombre: p.nombre,
              descripcion: p.descripcion ?? "",
              duracionMinutos: p.duracionMinutos ?? 0,
              numIntentos: p.numIntentos ?? 1,
            });
          }
        } catch {
          // Si no se encuentra o falla uno, continúa sin interrumpir el listado
        }
      }),
    );

    return asignaciones.map((asg) => {
      const ex = examenesMap.get(asg.examenId);
      return {
        ...asg,
        titulo: ex?.nombre ?? `Examen #${asg.examenId.substring(0, 8)}`,
        descripcion: ex?.descripcion ?? "",
        duracionMinutos: ex?.duracionMinutos ?? 0,
        numIntentos: ex?.numIntentos ?? 1,
        ultimoIntento: ultimoPorExamen.get(asg.examenId) ?? null,
      };
    });
  }

  async asignar(actor: Actor, usuarioId: string, examenId: string): Promise<Asignacion> {
    this.requireAdmin(actor);
    await this.validarUsuarioActivo(usuarioId);
    await this.validarPublicado(examenId);
    return this.repo.asignar(usuarioId, examenId, actor.usuarioId);
  }

  async asignarMasivo(actor: Actor, usuarioIds: string[], examenIds: string[]): Promise<ResultadoAsignarMasivo> {
    this.requireAdmin(actor);
    for (const examenId of examenIds) await this.validarPublicado(examenId);

    // Filtrar solo usuarios activos
    const activosIds: string[] = [];
    const inactivosIds: string[] = [];
    for (const uId of usuarioIds) {
      if (await this.esUsuarioActivo(uId)) {
        activosIds.push(uId);
      } else {
        inactivosIds.push(uId);
      }
    }

    const omitidasInactivos: DetalleOmisionAsignacion[] = [];
    for (const uId of inactivosIds) {
      for (const exId of examenIds) {
        omitidasInactivos.push({ usuarioId: uId, examenId: exId, motivo: "usuario_inactivo" });
      }
    }

    if (activosIds.length === 0) {
      return {
        creadas: 0,
        omitidas: usuarioIds.length * examenIds.length,
        omitidasDetalle: omitidasInactivos,
      };
    }

    const res = await this.repo.asignarMasivo(activosIds, examenIds, actor.usuarioId);
    return {
      creadas: res.creadas,
      omitidas: res.omitidas + omitidasInactivos.length,
      omitidasDetalle: [...res.omitidasDetalle, ...omitidasInactivos],
    };
  }

  async retirar(actor: Actor, usuarioId: string, examenId: string): Promise<void> {
    this.requireAdmin(actor);
    await this.repo.retirar(usuarioId, examenId, actor.usuarioId);
  }

  private async esUsuarioActivo(usuarioId: string): Promise<boolean> {
    if (!this.usuarios) return true;
    const u = await this.usuarios.findById(usuarioId);
    return u !== null && u.toPrimitives().estado === "activo";
  }

  private async validarUsuarioActivo(usuarioId: string): Promise<void> {
    if (!this.usuarios) return;
    const u = await this.usuarios.findById(usuarioId);
    if (!u || u.toPrimitives().estado !== "activo") {
      throw DomainError.precondition("No se puede asignar un examen a un usuario inactivo");
    }
  }

  private async validarPublicado(examenId: string): Promise<void> {
    const examen = await this.examenes.findById(examenId);
    if (!examen || !examen.esAsignable()) {
      throw DomainError.precondition("Solo se pueden asignar exámenes publicados");
    }
  }

  private requireAdmin(actor: Actor): void {
    if (actor.rol !== "admin") throw DomainError.forbidden();
  }
}
