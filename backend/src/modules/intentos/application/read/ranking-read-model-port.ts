import type { RankingFila } from "./intento-read-port";

/** Puerto del read model de ranking (lectura/escritura), implementado en infrastructure. */
export interface RankingReadModelPort {
  guardarRanking(examenId: string, filas: RankingFila[]): Promise<void>;
  leerRanking(examenId: string): Promise<RankingFila[] | null>;
}
