import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IntentosService } from '../../../core/services/intentos';
import { ReportesService } from '../../../core/services/reportes';
import { AlertService } from '../../../core/services/alert';
import type { PanelDocente } from '../../../core/models/models';
import { ModalComponent } from '../../../shared/ui/modal';
import { formatFecha } from '../../../shared/utils/format';

interface Detalle {
  nombre: string;
  puntaje: number;
  correctas: number;
  incorrectas: number;
  noRespondidas: number;
  intentoId: string;
  examenId: string;
}

@Component({
  selector: 'app-panel-page',
  imports: [ModalComponent],
  templateUrl: './panel-page.html',
})
export class PanelPage {
  private readonly svc = inject(IntentosService);
  private readonly reportesSvc = inject(ReportesService);
  private readonly router = inject(Router);
  private readonly alertService = inject(AlertService);

  readonly panel = signal<PanelDocente | null>(null);
  readonly error = signal<string | null>(null);
  readonly detalle = signal<Detalle | null>(null);
  readonly tabActiva = signal<'pendientes' | 'enProceso' | 'finalizados' | 'todos'>('pendientes');

  protected readonly formatFecha = formatFecha;

  constructor() {
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    this.alertService.showLoading('Cargando información', 'Por favor espera mientras obtenemos la lista de exámenes...');
    try {
      const data = await this.svc.listarDocente();
      this.panel.set(data);
      this.error.set(null);
      
      // Selección inteligente de pestaña inicial en vista móvil / tablet
      if (data.enProceso && data.enProceso.length > 0) {
        this.tabActiva.set('enProceso');
      } else if (data.pendientes && data.pendientes.length > 0) {
        this.tabActiva.set('pendientes');
      } else if (data.finalizados && data.finalizados.length > 0) {
        this.tabActiva.set('finalizados');
      }
    } catch {
      this.error.set('No se pudieron cargar tus exámenes');
    } finally {
      this.alertService.close();
    }
  }

  disponible(fechaApertura: string): boolean {
    return new Date(fechaApertura).getTime() <= Date.now();
  }

  async iniciar(examenId: string): Promise<void> {
    this.alertService.showLoading('Iniciando examen', 'Cargando preguntas y configurando temporizador...');
    try {
      const { intento } = await this.svc.iniciar(examenId);
      await this.router.navigate(['/docente/intento', intento.id]);
    } catch {
      this.alertService.close();
      this.error.set('El examen aún no está habilitado o alcanzaste el número máximo de intentos');
    }
  }

  async continuar(intentoId: string): Promise<void> {
    this.alertService.showLoading('Reanudando examen', 'Recuperando tu progreso...');
    try {
      await this.router.navigate(['/docente/intento', intentoId]);
    } catch {
      this.alertService.close();
    }
  }

  async revisar(intentoId: string): Promise<void> {
    this.alertService.showLoading('Cargando revisión', 'Obteniendo solucionario y respuestas...');
    try {
      await this.router.navigate(['/docente/revision', intentoId]);
    } catch {
      this.alertService.close();
    }
  }

  async descargarExamenPdf(examenId: string): Promise<void> {
    this.alertService.showLoading('Generando PDF', 'Descargando documento del examen y solucionario...');
    try {
      await this.reportesSvc.descargarExamenPdf(examenId);
      this.alertService.close();
    } catch {
      this.alertService.close();
      this.alertService.showError({ titulo: 'Error', mensaje: 'No se pudo descargar el archivo PDF.' });
    }
  }

  verDetalle(i: {
    id: string;
    nombre: string;
    puntaje: number;
    correctas: number;
    incorrectas: number;
    noRespondidas: number;
    examenId: string;
  }): void {
    this.detalle.set({
      nombre: i.nombre,
      puntaje: i.puntaje,
      correctas: i.correctas,
      incorrectas: i.incorrectas,
      noRespondidas: i.noRespondidas,
      intentoId: i.id,
      examenId: i.examenId,
    });
  }
}
