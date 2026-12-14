import { DomainError } from "../../../../shared/kernel/domain/errors";
import type { Actor } from "../../../../shared/kernel/domain/types";
import type { ExamenRepository } from "../../../examenes/public";
import type { IntentoProps } from "../../domain/intento";
import type { IntentoRepository } from "../../domain/intento-repository";
import { IntentoBase } from "../intento-base";
import type { ExamenParaDocente } from "../tipos";

export interface PreguntaRevision {
  id: string;
  moduloId: string;
  orden: number;
  enunciado: string;
  imagenes: string[];
  alternativas: { id: string; texto: string; esCorrecta: boolean }[];
  alternativaMarcadaId: string | null;
  alternativaCorrectaId: string | null;
}

export interface RevisionResultado {
  intento: IntentoProps;
  examen: ExamenParaDocente;
  preguntas: PreguntaRevision[];
}

/** Query: revisión del examen finalizado (solo lectura, con respuestas correctas). */
export class RevisarQuery extends IntentoBase {
  constructor(repo: IntentoRepository, examenes: ExamenRepository) {
    super(repo, examenes);
  }

  async ejecutar(actor: Actor, intentoId: string): Promise<RevisionResultado> {
    const intento = await this.requerirPropietario(actor, intentoId);
    if (intento.estado !== "finalizado") throw DomainError.precondition("El intento no ha finalizado");
    const [preguntas, respuestas] = await Promise.all([
      this.examenes.listarPreguntas(intento.examenId),
      this.repo.obtenerRespuestas(intentoId),
    ]);
    const mapa = new Map(respuestas.map((r) => [r.preguntaId, r.alternativaId]));
    return {
      intento,
      examen: await this.examenParaDocente(intento.examenId),
      preguntas: preguntas.map((p) => ({
        id: p.id,
        moduloId: p.moduloId,
        orden: p.orden,
        enunciado: p.enunciado,
        imagenes: p.imagenes,
        alternativas: p.alternativas,
        alternativaMarcadaId: mapa.get(p.id) ?? null,
        alternativaCorrectaId: p.alternativas.find((a) => a.esCorrecta)?.id ?? null,
      })),
    };
  }
}
