import { Injectable } from '@angular/core';
import { call } from '../firebase/firebase';
import type { EstadoExamen, Examen, ExamenDetalle, ModalidadPuntaje, Modulo, Pregunta } from '../models/models';

export interface ExamenFiltro {
  estado?: EstadoExamen;
  texto?: string;
  incluirEliminados?: boolean;
  pageSize?: number;
  cursor?: string | null;
}

export interface CrearExamenInput {
  nombre: string;
  descripcion: string;
  fechaApertura: string;
  duracionMinutos: number;
  modalidadPuntaje: ModalidadPuntaje;
  constanteExamen: number | null;
  numIntentos: number;
  urlExamen?: string | null;
  urlSolucionario?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ExamenesService {
  listar(input: ExamenFiltro = {}) {
    return call<ExamenFiltro, { items: Examen[]; nextCursor: string | null }>('examenesListar', {
      pageSize: 100,
      ...input,
    });
  }

  obtener(examenId: string) {
    return call<{ examenId: string }, ExamenDetalle>('examenesObtener', { examenId });
  }

  crear(input: CrearExamenInput) {
    return call<CrearExamenInput, Examen>('examenesCrear', input);
  }

  actualizar(input: Partial<CrearExamenInput> & { examenId: string; estado?: EstadoExamen }) {
    return call<typeof input, Examen>('examenesActualizar', input);
  }

  cambiarEstado(examenId: string, estado: EstadoExamen) {
    return call<{ examenId: string; estado: EstadoExamen }, Examen>('examenesCambiarEstado', {
      examenId,
      estado,
    });
  }

  duplicar(examenId: string, nombre?: string) {
    return call<{ examenId: string; nombre?: string }, Examen>('examenesDuplicar', { examenId, nombre });
  }

  eliminar(examenId: string) {
    return call<{ examenId: string }, { examenId: string }>('examenesEliminar', { examenId });
  }

  restaurar(examenId: string) {
    return call<{ examenId: string }, Examen>('examenesRestaurar', { examenId });
  }

  guardarModulos(examenId: string, modulos: Modulo[]) {
    return call<{ examenId: string; modulos: Modulo[] }, Examen>('modulosGuardar', { examenId, modulos });
  }

  guardarPregunta(examenId: string, pregunta: Pregunta) {
    return call<{ examenId: string; pregunta: Pregunta }, { examenId: string; preguntaId: string }>(
      'preguntasGuardar',
      { examenId, pregunta },
    );
  }

  eliminarPregunta(examenId: string, preguntaId: string) {
    return call<{ examenId: string; preguntaId: string }, { examenId: string; preguntaId: string }>(
      'preguntasEliminar',
      { examenId, preguntaId },
    );
  }
}
