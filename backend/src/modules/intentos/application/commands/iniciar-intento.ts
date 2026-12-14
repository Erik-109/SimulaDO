import { DomainError } from "../../../../shared/kernel/domain/errors";
import type { Actor } from "../../../../shared/kernel/domain/types";
import type { ExamenRepository } from "../../../examenes/public";
import type { AsignacionReader } from "../../../asignacion/public";
import type { IntentoProps } from "../../domain/intento";
import type { IntentoRepository } from "../../domain/intento-repository";
import { IntentoBase } from "../intento-base";
import type { ExamenParaDocente } from "../tipos";

/** Command: inicia (o reanuda) un intento de examen del docente. */
export class IniciarIntento extends IntentoBase {
  constructor(
    repo: IntentoRepository,
    examenes: ExamenRepository,
    private readonly asignaciones: AsignacionReader,
  ) {
    super(repo, examenes);
  }

  async ejecutar(actor: Actor, examenId: string): Promise<{ intento: IntentoProps; examen: ExamenParaDocente }> {
    this.requireDocente(actor);
    const examen = await this.examenes.findById(examenId);
    if (!examen || !examen.esAsignable()) throw DomainError.precondition("El examen no está disponible");
    const asignacion = await this.asignaciones.findActiva(actor.usuarioId, examenId);
    if (!asignacion) throw DomainError.forbidden("No tiene el examen asignado");

    const enProceso = await this.repo.findEnProceso(actor.usuarioId, examenId);
    if (enProceso) return { intento: enProceso, examen: await this.examenParaDocente(examenId) };

    const props = examen.toPrimitives();
    if (props.fechaApertura.getTime() > Date.now()) {
      throw DomainError.precondition("El examen aún no está habilitado");
    }
    const numero = (await this.repo.contarIntentos(actor.usuarioId, examenId)) + 1;
    if (props.numIntentos < numero) throw DomainError.precondition("Se alcanzó el número máximo de intentos");

    const id = await this.repo.nextId();
    const ahora = new Date();
    const intento = await this.repo.crear(
      {
        id,
        usuarioId: actor.usuarioId,
        examenId,
        asignacionId: asignacion.id,
        numeroIntento: numero,
        estado: "enProceso",
        fechaInicio: ahora,
        tiempoLimite: new Date(ahora.getTime() + props.duracionMinutos * 60_000),
        fechaFin: null,
        motivoFin: null,
        puntaje: 0,
        correctas: 0,
        incorrectas: 0,
        noRespondidas: 0,
      },
      actor.usuarioId,
    );
    return { intento, examen: await this.examenParaDocente(examenId) };
  }
}
