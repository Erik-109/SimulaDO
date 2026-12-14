import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AsignacionService } from '../../../core/services/asignacion';
import { ExamenesService } from '../../../core/services/examenes';
import { UsuariosService } from '../../../core/services/usuarios';
import { AlertService } from '../../../core/services/alert';
import type { Asignacion, Examen, Usuario } from '../../../core/models/models';
import { ModalComponent } from '../../../shared/ui/modal';

@Component({
  selector: 'app-asignacion-page',
  imports: [CommonModule, ModalComponent, FormsModule],
  templateUrl: './asignacion-page.html',
})
export class AsignacionPage {
  private readonly router = inject(Router);
  private readonly asignacionSvc = inject(AsignacionService);
  private readonly usuarioSvc = inject(UsuariosService);
  private readonly examenSvc = inject(ExamenesService);
  private readonly alertService = inject(AlertService);

  // Modal Docentes para Asignación Individual
  readonly modalDocentesAbierto = signal<boolean>(false);
  readonly docentesList = signal<Usuario[]>([]);
  readonly cargandoDocentes = signal<boolean>(false);
  readonly errorDocentes = signal<string | null>(null);
  readonly busquedaDocente = signal<string>(''); // Texto ingresado en el input
  readonly filtroAplicado = signal<string>('');   // Filtro confirmado al pulsar Buscar
  readonly pageDocentes = signal<number>(1);
  readonly pageSizeDocentes = signal<number>(10);
  readonly totalDocentesFiltrados = signal<number>(0);
  readonly totalPagesDocentes = signal<number>(1);

  readonly inicioRegistroDocente = computed(() => {
    if (this.totalDocentesFiltrados() === 0) return 0;
    return (this.pageDocentes() - 1) * this.pageSizeDocentes() + 1;
  });

  readonly finRegistroDocente = computed(() => {
    return Math.min(this.pageDocentes() * this.pageSizeDocentes(), this.totalDocentesFiltrados());
  });

  readonly docentes = signal<Usuario[]>([]);
  readonly publicados = signal<Examen[]>([]);
  readonly msg = signal<string | null>(null);
  readonly docenteIndividual = signal('');
  readonly asignados = signal<Set<string>>(new Set());
  readonly asignacionesMap = signal<Map<string, Asignacion>>(new Map());

  // Modal para rehabilitar / extender tiempo
  readonly modalRehabilitarAbierto = signal(false);
  readonly examenParaRehabilitar = signal<Examen | null>(null);
  readonly opcionTiempo = signal<'defecto' | 'personalizado'>('defecto');
  readonly minutosExtra = signal<number>(30);

  selUsuarios = new Set<string>();
  selExamenes = new Set<string>();

  get totalDocentes() { return this.docentes().length; }
  get totalPublicados() { return this.publicados().length; }

  get docenteSeleccionado(): Usuario | undefined {
    return this.docentes().find((d) => d.id === this.docenteIndividual());
  }

  constructor() {
    void this.cargar();
  }

  abrirModalDocentes(): void {
    this.modalDocentesAbierto.set(true);
    this.busquedaDocente.set('');
    this.filtroAplicado.set('');
    this.pageDocentes.set(1);
    void this.cargarDocentes();
  }

  cerrarModalDocentes(): void {
    this.modalDocentesAbierto.set(false);
  }

  buscarDocentes(): void {
    // El único que gatilla la llamada al servicio es el botón Buscar
    this.filtroAplicado.set(this.busquedaDocente().trim());
    this.pageDocentes.set(1);
    void this.cargarDocentes();
  }

  limpiarBusquedaDocentes(): void {
    // Al quitar el dato solo se limpia el input, NO se gatilla la llamada al servicio
    this.busquedaDocente.set('');
  }

  cambiarPaginaDocentes(p: number): void {
    if (p < 1 || p > this.totalPagesDocentes() || p === this.pageDocentes()) return;
    this.pageDocentes.set(p);
    void this.cargarDocentes();
  }

  async cargarDocentes(): Promise<void> {
    this.cargandoDocentes.set(true);
    this.errorDocentes.set(null);
    try {
      const res = await this.usuarioSvc.listar({
        rol: 'docente',
        estado: 'activo',
        texto: this.filtroAplicado() || undefined,
        page: this.pageDocentes(),
        pageSize: this.pageSizeDocentes(),
      });
      this.docentesList.set(res.items);
      this.totalDocentesFiltrados.set(res.total ?? res.items.length);
      this.totalPagesDocentes.set(res.totalPages ?? 1);
    } catch {
      this.errorDocentes.set('No se pudieron cargar los docentes activos.');
    } finally {
      this.cargandoDocentes.set(false);
    }
  }

  irAAsignacionMasiva(): void {
    void this.router.navigate(['/admin/asignacion/masiva']);
  }

  irADetalleDocente(docenteId: string): void {
    this.cerrarModalDocentes();
    void this.router.navigate(['/admin/usuarios', docenteId, 'detalle'], {
      queryParams: { tab: 'examenes' },
    });
  }

  private async cargar(): Promise<void> {
    const [u, e] = await Promise.all([
      this.usuarioSvc.listar({ rol: 'docente', estado: 'activo', pageSize: 1000 }),
      this.examenSvc.listar({ estado: 'publicado' }),
    ]);
    this.docentes.set(u.items.filter((doc) => doc.estado === 'activo'));
    this.publicados.set(e.items);
  }

  toggleUsuario(id: string): void {
    if (this.selUsuarios.has(id)) this.selUsuarios.delete(id);
    else this.selUsuarios.add(id);
  }

  toggleExamen(id: string): void {
    if (this.selExamenes.has(id)) this.selExamenes.delete(id);
    else this.selExamenes.add(id);
  }

  async recargarAsignacionesDocente(usuarioId: string): Promise<void> {
    if (!usuarioId) {
      this.asignados.set(new Set());
      this.asignacionesMap.set(new Map());
      return;
    }
    const asgs = await this.asignacionSvc.listarPorDocente(usuarioId);
    const nuevoSet = new Set<string>();
    const nuevoMap = new Map<string, Asignacion>();
    asgs.filter((a) => a.estado === 'asignado').forEach((a) => {
      nuevoSet.add(a.examenId);
      nuevoMap.set(a.examenId, a);
    });
    this.asignados.set(nuevoSet);
    this.asignacionesMap.set(nuevoMap);
  }

  getIntentoInfo(examenId: string) {
    return this.asignacionesMap().get(examenId)?.ultimoIntento ?? null;
  }

  abrirModalRehabilitar(examen: Examen): void {
    this.examenParaRehabilitar.set(examen);
    this.opcionTiempo.set('defecto');
    this.minutosExtra.set(examen.duracionMinutos || 30);
    this.modalRehabilitarAbierto.set(true);
  }

  cerrarModalRehabilitar(): void {
    this.modalRehabilitarAbierto.set(false);
    this.examenParaRehabilitar.set(null);
  }

  async ejecutarRehabilitar(): Promise<void> {
    const examen = this.examenParaRehabilitar();
    const usuarioId = this.docenteIndividual();
    if (!examen || !usuarioId) return;

    const minutos = this.opcionTiempo() === 'defecto'
      ? examen.duracionMinutos
      : Math.max(1, this.minutosExtra());

    this.cerrarModalRehabilitar();
    this.alertService.showLoading('Rehabilitando examen', `Asignando ${minutos} minutos y reactivando examen...`);

    try {
      await this.asignacionSvc.rehabilitarExamen(usuarioId, examen.id, minutos);
      await this.recargarAsignacionesDocente(usuarioId);
      this.alertService.showInfo({
        titulo: 'Examen Rehabilitado',
        mensaje: `El examen "${examen.nombre}" ha sido habilitado nuevamente en estado "En Proceso" con ${minutos} minutos disponibles para el docente.`,
        textoConfirmar: 'Entendido',
      });
    } catch {
      this.alertService.showError({
        titulo: 'Error',
        mensaje: 'No se pudo rehabilitar el examen. Verifica los datos e intenta nuevamente.',
      });
    }
  }

  async asignarMasivo(): Promise<void> {
    this.msg.set(null);
    if (this.selUsuarios.size === 0 || this.selExamenes.size === 0) {
      this.msg.set('Selecciona al menos un docente y un examen');
      return;
    }
    
    this.alertService.showConfirm({
      titulo: '¿Ejecutar asignación masiva?',
      mensaje: `Estás a punto de asignar ${this.selExamenes.size} examen(es) a ${this.selUsuarios.size} docente(s).`,
      etiqueta: 'Asignación',
      subEtiqueta: 'Proceso por Lotes',
      textoConfirmar: 'Proceder con Asignación',
      textoCancelar: 'Cancelar',
      onConfirm: async () => {
        this.alertService.showLoading('Procesando asignaciones', 'Creando los registros de examen...');
        try {
          const res = await this.asignacionSvc.asignarMasivo([...this.selUsuarios], [...this.selExamenes]);
          this.alertService.showInfo({
            titulo: 'Asignación Completada',
            mensaje: `Se crearon ${res.creadas} asignaciones nuevas. (Omitidas por ya existir o inactivos: ${res.omitidas})`,
            textoConfirmar: 'Entendido'
          });
          this.msg.set(`Asignaciones creadas: ${res.creadas} · omitidas: ${res.omitidas}`);
          
          // Limpiar selección masiva
          this.selUsuarios.clear();
          this.selExamenes.clear();

          // Sincronizar asignaciones individuales de inmediato si hay un docente seleccionado
          const docActual = this.docenteIndividual();
          if (docActual) {
            await this.recargarAsignacionesDocente(docActual);
          }
        } catch (e) {
          this.alertService.showError({
            titulo: 'Error de Asignación',
            mensaje: 'No se pudo completar el proceso de asignación masiva.'
          });
        }
      }
    });
  }

  async onDocente(event: Event): Promise<void> {
    const usuarioId = (event.target as HTMLSelectElement).value;
    this.docenteIndividual.set(usuarioId);
    await this.recargarAsignacionesDocente(usuarioId);
  }

  async toggleIndividual(examenId: string): Promise<void> {
    const usuarioId = this.docenteIndividual();
    if (!usuarioId) return;
    
    const asignando = !this.asignados().has(examenId);
    this.alertService.showLoading(
      asignando ? 'Asignando examen' : 'Retirando examen', 
      'Actualizando los registros de asignación...'
    );
    
    try {
      if (!asignando) {
        await this.asignacionSvc.retirar(usuarioId, examenId);
      } else {
        await this.asignacionSvc.asignar(usuarioId, examenId);
      }
      await this.recargarAsignacionesDocente(usuarioId);
      this.alertService.close();
    } catch (e) {
      this.alertService.showError({
        titulo: 'Fallo en la operación',
        mensaje: `No se pudo ${asignando ? 'asignar' : 'retirar'} el examen. Intenta de nuevo.`
      });
    }
  }
}
