import { DomainError } from "../../../../shared/kernel/domain/errors";
import type { Actor } from "../../../../shared/kernel/domain/types";
import type { ExamenRepository } from "../../../examenes/public";
import type { AsignacionReader } from "../../../asignacion/public";
import type { IntentoRepository } from "../../domain/intento-repository";
import { IntentoBase } from "../intento-base";

export interface RehabilitarResultado {
  ok: boolean;
  intentoId: string;
  minutos: number;
  tiempoLimite: string;
}

/** Command: Permite al admin volver a habilitar un examen a un docente (o extender tiempo). */
export class RehabilitarIntento extends IntentoBase {
  constructor(
    repo: IntentoRepository,
    examenes: ExamenRepository,
    private readonly asignaciones: AsignacionReader,
  ) {
    super(repo, examenes);
  }

  async ejecutar(
    actor: Actor,
    usuarioId: string,
    examenId: string,
    minutos?: number,
  ): Promise<RehabilitarResultado> {
    this.requireAdmin(actor);

    const examen = await this.examenes.findById(examenId);
    if (!examen) {
      throw DomainError.notFound("El examen no existe");
    }

    const asignacion = await this.asignaciones.findActiva(usuarioId, examenId);
    if (!asignacion) {
      throw DomainError.precondition("El examen no está asignado activamente al docente");
    }

    const duracion = minutos && minutos > 0 ? minutos : examen.toPrimitives().duracionMinutos;
    const ahora = new Date();
    const nuevoLimite = new Date(ahora.getTime() + duracion * 60_000);

    const intentos = await this.repo.listarPorUsuario(usuarioId);
    const intentosExamen = intentos.filter((it) => it.examenId === examenId);
    intentosExamen.sort((a, b) => b.numeroIntento - a.numeroIntento);
    const ultimo = intentosExamen[0];

    if (ultimo) {
      await this.repo.reabrir(ultimo.id, nuevoLimite, actor.usuarioId);
      return {
        ok: true,
        intentoId: ultimo.id,
        minutos: duracion,
        tiempoLimite: nuevoLimite.toISOString(),
      };
    } else {
      const id = await this.repo.nextId();
      await this.repo.crear(
        {
          id,
          usuarioId,
          examenId,
          asignacionId: asignacion.id,
          numeroIntento: 1,
          estado: "enProceso",
          fechaInicio: ahora,
          tiempoLimite: nuevoLimite,
          fechaFin: null,
          motivoFin: null,
          puntaje: 0,
          correctas: 0,
          incorrectas: 0,
          noRespondidas: 0,
        },
        actor.usuarioId,
      );
      return {
        ok: true,
        intentoId: id,
        minutos: duracion,
        tiempoLimite: nuevoLimite.toISOString(),
      };
    }
  }
}
