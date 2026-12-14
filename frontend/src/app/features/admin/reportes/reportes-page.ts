import { Component, inject, signal } from '@angular/core';
import { ExamenesService } from '../../../core/services/examenes';
import { ReportesService } from '../../../core/services/reportes';
import { AlertService } from '../../../core/services/alert';
import type { Examen } from '../../../core/models/models';

@Component({
  selector: 'app-reportes-page',
  templateUrl: './reportes-page.html',
})
export class ReportesPage {
  private readonly examenSvc = inject(ExamenesService);
  private readonly reportesSvc = inject(ReportesService);
  private readonly alertService = inject(AlertService);

  readonly examenes = signal<Examen[]>([]);
  readonly examenId = signal('');
  readonly msg = signal<string | null>(null);

  constructor() {
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    const res = await this.examenSvc.listar();
    this.examenes.set(res.items);
  }

  onExamen(event: Event): void {
    this.examenId.set((event.target as HTMLSelectElement).value);
  }

  private async ejecutar(fn: () => Promise<void>): Promise<void> {
    this.msg.set(null);
    this.alertService.showLoading('Generando reporte', 'Por favor espera mientras se procesan los datos...');
    try {
      await fn();
      this.alertService.close();
    } catch {
      this.alertService.showError({
        titulo: 'Fallo al generar reporte',
        mensaje: 'Ocurrió un error procesando el archivo. Intenta de nuevo más tarde.'
      });
      this.msg.set('No se pudo generar el reporte.');
    }
  }

  docentes(formato: 'pdf' | 'xlsx'): void {
    void this.ejecutar(() => this.reportesSvc.descargarDocentes(formato));
  }

  docentesPorExamen(): void {
    void this.ejecutar(() => this.reportesSvc.descargarDocentes('pdf', this.examenId()));
  }

  ranking(formato: 'pdf' | 'xlsx'): void {
    void this.ejecutar(() => this.reportesSvc.descargarRanking(this.examenId(), formato));
  }

  examenPdf(tipo: 'solucionario' | 'examen' = 'solucionario'): void {
    void this.ejecutar(() => this.reportesSvc.descargarExamenPdf(this.examenId(), tipo));
  }
}
