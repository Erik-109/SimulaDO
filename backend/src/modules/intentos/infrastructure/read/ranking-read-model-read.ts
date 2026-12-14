import type { IntentoRepository } from "../../domain/intento-repository";
import { aRankingFila, type IntentoReadPort, type RankingFila } from "../../application/read/intento-read-port";
import type { RankingReadModelPort } from "../../application/read/ranking-read-model-port";

/**
 * Implementación de lectura preferente: usa el read model materializado y, si no existe,
 * cae a consultas directas (fallback). Permite migrar sin romper la lectura.
 */
export class RankingReadModelRead implements IntentoReadPort {
  constructor(
    private readonly repo: IntentoRepository,
    private readonly modelo: RankingReadModelPort,
  ) {}

  async rankingPorExamen(examenId: string): Promise<RankingFila[]> {
    const materializado = await this.modelo.leerRanking(examenId);
    if (materializado) return materializado;
    const directo = await this.repo.listarFinalizadosPorExamen(examenId);
    return directo.map(aRankingFila);
  }
}
