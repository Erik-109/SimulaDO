import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AsignacionService } from '../../../core/services/asignacion';
import { ExamenesService } from '../../../core/services/examenes';
import { UsuariosService } from '../../../core/services/usuarios';
import { AlertService } from '../../../core/services/alert';
import type { Examen, Usuario } from '../../../core/models/models';

@Component({
  selector: 'app-asignacion-masiva-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './asignacion-masiva-page.html',
})
export class AsignacionMasivaPage {
  private readonly router = inject(Router);
  private readonly asignacionSvc = inject(AsignacionService);
  private readonly usuarioSvc = inject(UsuariosService);
  private readonly examenSvc = inject(ExamenesService);
  private readonly alertService = inject(AlertService);

  readonly cargando = signal<boolean>(true);
  readonly procesando = signal<boolean>(false);
  readonly docentes = signal<Usuario[]>([]);
  readonly examenes = signal<Examen[]>([]);

  readonly busquedaDocente = signal<string>('');
  readonly filtroNivel = signal<string>('todos');
  readonly busquedaExamen = signal<string>('');

  readonly selDocentes = signal<Set<string>>(new Set());
  readonly selExamenes = signal<Set<string>>(new Set());

  readonly docentesFiltrados = computed(() => {
    const q = this.busquedaDocente().trim().toLowerCase();
    const nivel = this.filtroNivel();
    return this.docentes().filter((d) => {
      const matchNivel = nivel === 'todos' || (d.nivel?.toLowerCase() === nivel.toLowerCase());
      if (!matchNivel) return false;
      if (!q) return true;
      const nom = `${d.nombres} ${d.apellidos ?? ''}`.toLowerCase();
      const dni = (d.dni ?? '').toLowerCase();
      const cel = (d.celular ?? '').toLowerCase();
      return nom.includes(q) || dni.includes(q) || cel.includes(q);
    });
  });

  readonly examenesFiltrados = computed(() => {
    const q = this.busquedaExamen().trim().toLowerCase();
    return this.examenes().filter((e) => {
      if (!q) return true;
      const nom = (e.nombre ?? '').toLowerCase();
      const desc = (e.descripcion ?? '').toLowerCase();
      return nom.includes(q) || desc.includes(q);
    });
  });

  readonly totalSeleccionadosDocentes = computed(() => this.selDocentes().size);
  readonly totalSeleccionadosExamenes = computed(() => this.selExamenes().size);
  readonly totalPosiblesAsignaciones = computed(
    () => this.totalSeleccionadosDocentes() * this.totalSeleccionadosExamenes()
  );

  readonly todosDocentesVisiblesSeleccionados = computed(() => {
    const visibles = this.docentesFiltrados();
    if (visibles.length === 0) return false;
    const sel = this.selDocentes();
    return visibles.every((d) => sel.has(d.id));
  });

  readonly todosExamenesVisiblesSeleccionados = computed(() => {
    const visibles = this.examenesFiltrados();
    if (visibles.length === 0) return false;
    const sel = this.selExamenes();
    return visibles.every((e) => sel.has(e.id));
  });

  constructor() {
    void this.cargarDatos();
  }

  async cargarDatos(): Promise<void> {
    this.cargando.set(true);
    try {
      const [uRes, eRes] = await Promise.all([
        this.usuarioSvc.listar({ rol: 'docente', estado: 'activo', pageSize: 1000 }),
        this.examenSvc.listar({ estado: 'publicado' }),
      ]);
      this.docentes.set(uRes.items.filter((doc) => doc.estado === 'activo'));
      this.examenes.set(eRes.items);
    } catch {
      this.alertService.showError({
        titulo: 'Error al cargar datos',
        mensaje: 'No se pudieron recuperar los docentes activos o exámenes publicados.',
      });
    } finally {
      this.cargando.set(false);
    }
  }

  toggleDocente(id: string): void {
    const nuevo = new Set(this.selDocentes());
    if (nuevo.has(id)) {
      nuevo.delete(id);
    } else {
      nuevo.add(id);
    }
    this.selDocentes.set(nuevo);
  }

  toggleTodosDocentesVisibles(): void {
    const nuevo = new Set(this.selDocentes());
    const visibles = this.docentesFiltrados();
    if (this.todosDocentesVisiblesSeleccionados()) {
      for (const d of visibles) {
        nuevo.delete(d.id);
      }
    } else {
      for (const d of visibles) {
        nuevo.add(d.id);
      }
    }
    this.selDocentes.set(nuevo);
  }

  deseleccionarTodosDocentes(): void {
    this.selDocentes.set(new Set());
  }

  toggleExamen(id: string): void {
    const nuevo = new Set(this.selExamenes());
    if (nuevo.has(id)) {
      nuevo.delete(id);
    } else {
      nuevo.add(id);
    }
    this.selExamenes.set(nuevo);
  }

  toggleTodosExamenesVisibles(): void {
    const nuevo = new Set(this.selExamenes());
    const visibles = this.examenesFiltrados();
    if (this.todosExamenesVisiblesSeleccionados()) {
      for (const e of visibles) {
        nuevo.delete(e.id);
      }
    } else {
      for (const e of visibles) {
        nuevo.add(e.id);
      }
    }
    this.selExamenes.set(nuevo);
  }

  deseleccionarTodosExamenes(): void {
    this.selExamenes.set(new Set());
  }

  limpiarTodo(): void {
    this.selDocentes.set(new Set());
    this.selExamenes.set(new Set());
  }

  async procesarAsignacionMasiva(): Promise<void> {
    const numDocentes = this.totalSeleccionadosDocentes();
    const numExamenes = this.totalSeleccionadosExamenes();

    if (numDocentes === 0 || numExamenes === 0) {
      this.alertService.showError({
        titulo: 'Selección incompleta',
        mensaje: 'Debes seleccionar al menos un docente y un examen para procesar la asignación.',
      });
      return;
    }

    const docenteIds = Array.from(this.selDocentes());
    const examenIds = Array.from(this.selExamenes());

    this.alertService.showConfirm({
      titulo: '¿Ejecutar asignación masiva?',
      mensaje: `Estás a punto de asignar ${numExamenes} examen(es) a ${numDocentes} docente(s). En total se gestionarán ${numDocentes * numExamenes} asignaciones.`,
      etiqueta: 'Asignación Masiva',
      subEtiqueta: 'Procesamiento en Lote',
      textoConfirmar: 'Sí, procesar asignación',
      textoCancelar: 'Cancelar',
      onConfirm: async () => {
        this.procesando.set(true);
        this.alertService.showLoading(
          'Procesando asignaciones masivas',
          'Generando registros en la base de datos...'
        );

        try {
          const res = await this.asignacionSvc.asignarMasivo(docenteIds, examenIds);
          const omitidas = res.omitidas ?? 0;
          const detalles = res.omitidasDetalle ?? [];
          const yaAsignadas = detalles.filter((d) => d.motivo === 'ya_asignado');

          // Mapear nombres para detalle
          const lineasOmitidas = yaAsignadas.map((item) => {
            const doc = this.docentes().find((d) => d.id === item.usuarioId);
            const nombreDocente = doc ? `${doc.nombres} ${doc.apellidos ?? ''}`.trim() : item.usuarioId;
            const ex = this.examenes().find((e) => e.id === item.examenId);
            const nombreExamen = ex ? ex.nombre : item.examenId;
            return `• ${nombreDocente}: "${nombreExamen}"`;
          });

          if (res.creadas > 0 && omitidas > 0) {
            let mensaje = `Se asignaron ${res.creadas} examen(es) correctamente.\n\nNo se asignó el examen a los siguientes docentes porque ya se encontraba asignado:\n${lineasOmitidas.slice(0, 8).join('\n')}`;
            if (lineasOmitidas.length > 8) {
              mensaje += `\n... y ${lineasOmitidas.length - 8} más ya asignados.`;
            }
            this.alertService.showWarning({
              titulo: 'Asignación procesada con advertencias',
              mensaje,
              textoConfirmar: 'Entendido',
            });
            this.limpiarTodo();
          } else if (res.creadas === 0 && omitidas > 0) {
            let mensaje = `No se realizaron nuevas asignaciones.\n\nEl examen no se asignó a los docentes seleccionados porque ya se encontraba asignado previamente:\n${lineasOmitidas.slice(0, 8).join('\n')}`;
            if (lineasOmitidas.length > 8) {
              mensaje += `\n... y ${lineasOmitidas.length - 8} más ya asignados.`;
            }
            this.alertService.showInfo({
              titulo: 'Exámenes ya asignados',
              mensaje,
              textoConfirmar: 'Entendido',
            });
          } else {
            this.alertService.showInfo({
              titulo: 'Asignación Masiva Exitosa',
              mensaje: `Se asignaron correctamente ${res.creadas} examen(es) a los docentes seleccionados.`,
              textoConfirmar: 'Aceptar',
            });
            this.limpiarTodo();
          }
        } catch (e) {
          this.alertService.showError({
            titulo: 'Error en asignación masiva',
            mensaje: (e as Error).message || 'Ocurrió un error inesperado al procesar las asignaciones.',
          });
        } finally {
          this.procesando.set(false);
        }
      },
    });
  }

  volver(): void {
    void this.router.navigate(['/admin/asignacion']);
  }
}
