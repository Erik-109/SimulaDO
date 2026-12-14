import type { IntentoRepository } from "../../domain/intento-repository";
import { aRankingFila, type RankingFila } from "../read/intento-read-port";
import type { RankingReadModelPort } from "../read/ranking-read-model-port";

/**
 * Un evento de escritura solo afecta al ranking si involucra un intento
 * finalizado (ahora o antes): crea un intento en proceso no agrega filas.
 */
export function debeProyectarRanking(
  before: { estado?: string } | undefined,
  after: { estado?: string } | undefined,
): boolean {
  return after?.estado === "finalizado" || before?.estado === "finalizado";
}

/** Command: (re)proyecta el read model de ranking de un examen. */
export class ProyectarRanking {
  constructor(
    private readonly repo: IntentoRepository,
    private readonly modelo: RankingReadModelPort,
  ) {}

  async ejecutar(examenId: string): Promise<RankingFila[]> {
    const intentos = await this.repo.listarFinalizadosPorExamen(examenId);
    const filas = intentos.map(aRankingFila);
    await this.modelo.guardarRanking(examenId, filas);
    return filas;
  }
}
