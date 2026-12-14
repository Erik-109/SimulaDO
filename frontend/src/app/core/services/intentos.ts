import { Injectable } from '@angular/core';
import { call } from '../firebase/firebase';
import type {
  ExamenDocente,
  Intento,
  PanelDocente,
  PreguntaRevision,
  RespuestaGuardada,
} from '../models/models';

export interface EnProcesoRespuesta {
  intento: Intento;
  examen: ExamenDocente;
  respuestas: RespuestaGuardada[];
  tiempoRestanteSegundos: number;
}

export interface RevisionRespuesta {
  intento: Intento;
  examen: ExamenDocente;
  preguntas: PreguntaRevision[];
}

@Injectable({ providedIn: 'root' })
export class IntentosService {
  listarDocente() {
    return call<Record<string, never>, PanelDocente>('intentosListarDocente', {});
  }

  iniciar(examenId: string) {
    return call<{ examenId: string }, { intento: Intento; examen: ExamenDocente }>('intentosIniciar', {
      examenId,
    });
  }

  obtenerEnProceso(intentoId: string) {
    return call<{ intentoId: string }, EnProcesoRespuesta>('intentosObtenerEnProceso', { intentoId });
  }

  guardarRespuesta(intentoId: string, preguntaId: string, alternativaId: string) {
    return call<{ intentoId: string; preguntaId: string; alternativaId: string }, { intentoId: string; guardadoEn: string }>(
      'intentosGuardarRespuesta',
      { intentoId, preguntaId, alternativaId },
    );
  }

  finalizar(intentoId: string, motivo: 'manual' | 'tiempo' = 'manual') {
    return call<{ intentoId: string; motivo: 'manual' | 'tiempo' }, Intento>('intentosFinalizar', {
      intentoId,
      motivo,
    });
  }

  revisar(intentoId: string) {
    return call<{ intentoId: string }, RevisionRespuesta>('resultadosRevisar', { intentoId });
  }
}
