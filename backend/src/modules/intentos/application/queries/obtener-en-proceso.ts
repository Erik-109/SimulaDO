import { DomainError } from "../../../../shared/kernel/domain/errors";
import type { Actor } from "../../../../shared/kernel/domain/types";
import type { ExamenRepository } from "../../../examenes/public";
import type { IntentoRepository } from "../../domain/intento-repository";
import { IntentoBase } from "../intento-base";
import type { ExamenParaDocente } from "../tipos";
import type { IntentoProps, Respuesta } from "../../domain/intento";

export interface EnProcesoResultado {
  intento: IntentoProps;
  examen: ExamenParaDocente;
  respuestas: Respuesta[];
  tiempoRestanteSegundos: number;
}

/** Query: intento en proceso con respuestas y tiempo restante (calculado en servidor). */
export class ObtenerEnProcesoQuery extends IntentoBase {
  constructor(repo: IntentoRepository, examenes: ExamenRepository) {
    super(repo, examenes);
  }

  async ejecutar(actor: Actor, intentoId: string): Promise<EnProcesoResultado> {
    const intento = await this.requerirPropietario(actor, intentoId);
    if (intento.estado === "enProceso" && intento.tiempoLimite.getTime() <= Date.now()) {
      await this.calcularYFinalizar(intento, "tiempo", actor.usuarioId);
      throw DomainError.precondition("El intento finalizó por tiempo agotado");
    }
    const [respuestas, examen] = await Promise.all([
      this.repo.obtenerRespuestas(intentoId),
      this.examenParaDocente(intento.examenId),
    ]);
    const restanteMs = Math.max(0, intento.tiempoLimite.getTime() - Date.now());
    return { intento, examen, respuestas, tiempoRestanteSegundos: Math.floor(restanteMs / 1000) };
  }
}
