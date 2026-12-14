import { Injectable } from '@angular/core';
import { descargarReporte } from '../firebase/firebase';

@Injectable({ providedIn: 'root' })
export class ReportesService {
  descargarDocentes(formato: 'pdf' | 'xlsx', examenId?: string) {
    return descargarReporte('reportesDocentes', this.limpiar({ formato, examenId }));
  }

  descargarRanking(examenId: string, formato: 'pdf' | 'xlsx') {
    return descargarReporte('reportesRanking', { formato, examenId });
  }

  descargarExamenPdf(examenId: string, tipo: 'solucionario' | 'examen' = 'solucionario') {
    return descargarReporte('reportesExamenPdf', { examenId, tipo });
  }

  private limpiar(params: Record<string, string | undefined>): Record<string, string> {
    return Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][],
    );
  }
}
