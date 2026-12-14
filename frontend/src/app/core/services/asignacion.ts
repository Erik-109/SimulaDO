import { Injectable } from '@angular/core';
import { call } from '../firebase/firebase';
import type { Asignacion, UltimoIntentoResumen } from '../models/models';

export interface DetalleOmisionAsignacion {
  usuarioId: string;
  examenId: string;
  motivo: 'ya_asignado' | 'usuario_inactivo';
}

export interface ResultadoAsignarMasivo {
  creadas: number;
  omitidas: number;
  omitidasDetalle?: DetalleOmisionAsignacion[];
}

export interface ExamenAsignadoDetalle {
  asignacionId: string;
  examenId: string;
  titulo: string;
  descripcion: string;
  duracionMinutos: number;
  numIntentos: number;
  estadoAsignacion: 'asignado' | 'retirado';
  ultimoIntento?: UltimoIntentoResumen | null;
}

@Injectable({ providedIn: 'root' })
export class AsignacionService {
  listarPorDocente(usuarioId: string) {
    return call<{ usuarioId: string }, Asignacion[]>('asignacionesListarPorDocente', { usuarioId });
  }

  async listarDetallePorDocente(usuarioId: string): Promise<ExamenAsignadoDetalle[]> {
    const asignaciones = await this.listarPorDocente(usuarioId);

    return (asignaciones || [])
      .filter((a) => a.estado === 'asignado')
      .map((a) => ({
        asignacionId: a.id,
        examenId: a.examenId,
        titulo: a.titulo ?? `Examen #${a.examenId.substring(0, 8)}`,
        descripcion: a.descripcion ?? '',
        duracionMinutos: a.duracionMinutos ?? 0,
        numIntentos: a.numIntentos ?? 1,
        estadoAsignacion: a.estado,
        ultimoIntento: a.ultimoIntento ?? null,
      }));
  }

  asignar(usuarioId: string, examenId: string) {
    return call<{ usuarioId: string; examenId: string }, { id: string }>('asignacionesAsignar', {
      usuarioId,
      examenId,
    });
  }

  asignarMasivo(usuarioIds: string[], examenIds: string[]) {
    return call<{ usuarioIds: string[]; examenIds: string[] }, ResultadoAsignarMasivo>(
      'asignacionesAsignarMasivo',
      { usuarioIds, examenIds },
    );
  }

  retirar(usuarioId: string, examenId: string) {
    return call<{ usuarioId: string; examenId: string }, { usuarioId: string; examenId: string }>(
      'asignacionesRetirar',
      { usuarioId, examenId },
    );
  }

  rehabilitarExamen(usuarioId: string, examenId: string, minutos?: number) {
    return call<{ usuarioId: string; examenId: string; minutos?: number }, { ok: boolean; intentoId: string; minutos: number; tiempoLimite: string }>(
      'asignacionesRehabilitarExamen',
      { usuarioId, examenId, minutos },
    );
  }
}
