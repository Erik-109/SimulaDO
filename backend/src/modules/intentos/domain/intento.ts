import type { EstadoIntento, ModalidadPuntaje, MotivoFin } from "../../../shared/kernel/domain/types";
import type { Pregunta } from "../../examenes/public";

export interface Respuesta {
  preguntaId: string;
  moduloId: string;
  alternativaId: string | null;
}

export interface IntentoProps {
  id: string;
  usuarioId: string;
  examenId: string;
  asignacionId: string;
  numeroIntento: number;
  estado: EstadoIntento;
  fechaInicio: Date;
  tiempoLimite: Date;
  fechaFin: Date | null;
  motivoFin: MotivoFin | null;
  puntaje: number;
  correctas: number;
  incorrectas: number;
  noRespondidas: number;
}

export interface ResultadoCalculado {
  puntaje: number;
  correctas: number;
  incorrectas: number;
  noRespondidas: number;
}

export interface PuntajeConfig {
  modalidadPuntaje: ModalidadPuntaje;
  constanteExamen: number | null;
  constantesPorModulo: Record<string, number>;
}

/**
 * Calcula el resultado del intento (FR.02.1.1):
 * - por examen: correctas × constanteExamen
 * - por módulo: suma(correctas_modulo × constante_modulo)
 * Las incorrectas y no respondidas no descuentan.
 */
export function calcularResultado(
  preguntas: Pregunta[],
  respuestas: Map<string, string | null>,
  config: PuntajeConfig,
): ResultadoCalculado {
  let correctas = 0;
  let incorrectas = 0;
  let noRespondidas = 0;
  const correctasPorModulo: Record<string, number> = {};

  for (const pregunta of preguntas) {
    const elegida = respuestas.get(pregunta.id) ?? null;
    if (elegida === null) {
      noRespondidas += 1;
      continue;
    }
    const correcta = pregunta.alternativas.find((a) => a.esCorrecta);
    if (correcta && correcta.id === elegida) {
      correctas += 1;
      correctasPorModulo[pregunta.moduloId] = (correctasPorModulo[pregunta.moduloId] ?? 0) + 1;
    } else {
      incorrectas += 1;
    }
  }

  const puntaje =
    config.modalidadPuntaje === "examen"
      ? correctas * (config.constanteExamen ?? 0)
      : Object.entries(correctasPorModulo).reduce(
          (total, [moduloId, n]) => total + n * (config.constantesPorModulo[moduloId] ?? 0),
          0,
        );

  return { puntaje, correctas, incorrectas, noRespondidas };
}
