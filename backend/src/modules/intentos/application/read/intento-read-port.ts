import type { IntentoProps } from "../../domain/intento";

/** Fila del read model de ranking (denormalizada, sin nombres). */
export interface RankingFila {
  usuarioId: string;
  puntaje: number;
  correctas: number;
  incorrectas: number;
  noRespondidas: number;
  fechaFin: string | null;
}

export function aRankingFila(intento: IntentoProps): RankingFila {
  return {
    usuarioId: intento.usuarioId,
    puntaje: intento.puntaje,
    correctas: intento.correctas,
    incorrectas: intento.incorrectas,
    noRespondidas: intento.noRespondidas,
    fechaFin: intento.fechaFin ? new Date(intento.fechaFin).toISOString() : null,
  };
}

/**
 * Puerto de lectura de intentos. Se resuelve preferentemente con el read model
 * materializado y, si no existe, con consultas directas (fallback).
 */
export interface IntentoReadPort {
  rankingPorExamen(examenId: string): Promise<RankingFila[]>;
}
