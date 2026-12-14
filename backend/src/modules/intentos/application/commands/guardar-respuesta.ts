import { DomainError } from "../../../../shared/kernel/domain/errors";
import type { Actor } from "../../../../shared/kernel/domain/types";
import type { ExamenRepository } from "../../../examenes/public";
import type { IntentoRepository } from "../../domain/intento-repository";
import { IntentoBase } from "../intento-base";

/** Command: guarda la respuesta marcada por el docente (autoguardado). */
export class GuardarRespuesta extends IntentoBase {
  constructor(repo: IntentoRepository, examenes: ExamenRepository) {
    super(repo, examenes);
  }

  async ejecutar(actor: Actor, intentoId: string, preguntaId: string, alternativaId: string): Promise<void> {
    const intento = await this.requerirPropietario(actor, intentoId);
    if (intento.estado !== "enProceso") throw DomainError.precondition("El intento no está en proceso");
    if (intento.tiempoLimite.getTime() <= Date.now()) {
      await this.calcularYFinalizar(intento, "tiempo", actor.usuarioId);
      throw DomainError.precondition("El tiempo del examen finalizó");
    }
    const pregunta = await this.examenes.obtenerPregunta(intento.examenId, preguntaId);
    if (!pregunta) throw DomainError.notFound("Pregunta no pertenece al examen");
    await this.repo.guardarRespuesta(
      intentoId,
      { preguntaId, moduloId: pregunta.moduloId, alternativaId },
      actor.usuarioId,
    );
  }
}
