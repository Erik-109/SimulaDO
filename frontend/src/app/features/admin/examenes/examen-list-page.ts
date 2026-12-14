import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ExamenesService } from '../../../core/services/examenes';
import { AlertService } from '../../../core/services/alert';
import type { EstadoExamen, Examen } from '../../../core/models/models';
import { badgeClass, estadoExamenVariant, formatFecha } from '../../../shared/utils/format';

@Component({
  selector: 'app-examen-list-page',
  templateUrl: './examen-list-page.html',
})
export class ExamenListPage {
  private readonly svc = inject(ExamenesService);
  private readonly router = inject(Router);
  private readonly alertService = inject(AlertService);

  readonly items = signal<Examen[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  get total() { return this.items().length; }
  get publicados() { return this.items().filter((e) => e.estado === 'publicado').length; }
  get borradores() { return this.items().filter((e) => e.estado === 'borrador').length; }
  get terminados() { return this.items().filter((e) => e.estado === 'terminado').length; }

  protected readonly badgeClass = badgeClass;
  protected readonly estadoExamenVariant = estadoExamenVariant;
  protected readonly formatFecha = formatFecha;

  constructor() {
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      const res = await this.svc.listar();
      this.items.set(res.items);
      this.error.set(null);
    } catch {
      this.error.set('No se pudieron cargar los exámenes');
    } finally {
      this.cargando.set(false);
    }
  }

  nuevo(): void {
    void this.router.navigate(['/admin/examenes', 'nuevo']);
  }

  editar(id: string): void {
    void this.router.navigate(['/admin/examenes', id]);
  }

  async cambiarEstado(examenId: string, estado: EstadoExamen): Promise<void> {
    if (estado === 'publicado') {
      this.alertService.showLoading(
        'Publicando examen',
        'Validando módulos y preguntas para habilitar las evaluaciones...',
      );
    }
    try {
      await this.svc.cambiarEstado(examenId, estado);
      if (estado === 'publicado') {
        this.alertService.close();
      }
      await this.cargar();
    } catch (err: unknown) {
      const error = err as { message?: string };
      this.alertService.showError({
        titulo: 'Error al cambiar estado',
        mensaje:
          error.message ||
          'No se pudo actualizar el estado del examen. Asegúrate de que tenga módulos y preguntas.',
      });
    }
  }

  async duplicar(examenId: string): Promise<void> {
    await this.svc.duplicar(examenId);
    await this.cargar();
  }

  async eliminar(examenId: string): Promise<void> {
    if (!window.confirm('¿Eliminar este examen? Podrás restaurarlo luego.')) return;
    await this.svc.eliminar(examenId);
    await this.cargar();
  }
}
