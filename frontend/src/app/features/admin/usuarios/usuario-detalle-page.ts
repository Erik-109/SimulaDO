import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UsuariosService } from '../../../core/services/usuarios';
import { AsignacionService, type ExamenAsignadoDetalle } from '../../../core/services/asignacion';
import { ExamenesService } from '../../../core/services/examenes';
import { AlertService } from '../../../core/services/alert';
import type { EstadoUsuario, Examen, Nivel, Rol, Usuario } from '../../../core/models/models';
import { badgeClass, estadoUsuarioVariant } from '../../../shared/utils/format';
import { ModalComponent } from '../../../shared/ui/modal';

@Component({
  selector: 'app-usuario-detalle-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ModalComponent],
  templateUrl: './usuario-detalle-page.html',
})
export class UsuarioDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly svc = inject(UsuariosService);
  private readonly asignacionSvc = inject(AsignacionService);
  private readonly examenSvc = inject(ExamenesService);
  private readonly fb = inject(FormBuilder);
  private readonly alertService = inject(AlertService);

  readonly usuario = signal<Usuario | null>(null);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly modoEdicion = signal(false); // Inicia bloqueado en solo lectura
  readonly error = signal<string | null>(null);

  // Modal para Agregar Examen no asignado
  readonly modalAgregarExamenAbierto = signal<boolean>(false);
  readonly examenesDisponibles = signal<Examen[]>([]);
  readonly cargandoDisponibles = signal<boolean>(false);
  readonly asignandoExamenId = signal<string | null>(null);
  readonly busquedaExamen = signal<string>('');
  readonly errorDisponibles = signal<string | null>(null);

  readonly examenesDisponiblesFiltrados = computed(() => {
    const txt = this.busquedaExamen().trim().toLowerCase();
    if (!txt) return this.examenesDisponibles();
    return this.examenesDisponibles().filter(
      (e) => e.nombre.toLowerCase().includes(txt) || (e.descripcion && e.descripcion.toLowerCase().includes(txt))
    );
  });

  // Control de pestañas: 'datos' | 'examenes'
  readonly pestanaActiva = signal<'datos' | 'examenes'>('datos');

  // Estado de exámenes del docente con memoria local (Lazy loading + Caché)
  readonly examenes = signal<ExamenAsignadoDetalle[]>([]);
  readonly cargandoExamenes = signal<boolean>(false);
  readonly examenesCargados = signal<boolean>(false);
  readonly errorExamenes = signal<string | null>(null);

  // Métricas calculadas sobre los exámenes asignados
  readonly totalAsignados = computed(() => this.examenes().length);
  readonly totalRendidos = computed(() =>
    this.examenes().filter((e) => e.ultimoIntento?.estado === 'finalizado').length
  );
  readonly totalPendientes = computed(() =>
    this.examenes().filter((e) => !e.ultimoIntento || e.ultimoIntento.estado !== 'finalizado').length
  );
  readonly promedioPuntaje = computed(() => {
    const rendidos = this.examenes().filter(
      (e) => e.ultimoIntento?.estado === 'finalizado' && typeof e.ultimoIntento.puntaje === 'number'
    );
    if (rendidos.length === 0) return null;
    const sum = rendidos.reduce((acc, curr) => acc + (curr.ultimoIntento?.puntaje ?? 0), 0);
    return (sum / rendidos.length).toFixed(2);
  });

  protected readonly badgeClass = badgeClass;
  protected readonly estadoUsuarioVariant = estadoUsuarioVariant;

  readonly form = this.fb.nonNullable.group({
    nombres: ['', Validators.required],
    apellidos: [''],
    dni: [''],
    celular: ['', [Validators.required, Validators.pattern(/^9\d{8}$/)]],
    nivel: [null as Nivel | null],
    rol: ['docente' as Rol, Validators.required],
    estado: ['activo' as EstadoUsuario, Validators.required],
    usuario: ['', Validators.required],
    password: [''],
  });

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      void this.router.navigate(['/admin/usuarios']);
      return;
    }
    await this.cargar(id);

    const tab = this.route.snapshot.queryParamMap.get('tab') || this.route.snapshot.queryParamMap.get('pestana');
    if (tab === 'examenes') {
      await this.seleccionarPestana('examenes');
    }
  }

  async cargar(id: string): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const u = await this.svc.obtener(id);
      this.usuario.set(u);
      this.poblarFormulario(u);
    } catch (e) {
      this.error.set((e as Error).message || 'No se pudo cargar la información del usuario.');
    } finally {
      this.cargando.set(false);
    }
  }

  private poblarFormulario(u: Usuario): void {
    this.form.patchValue({
      nombres: u.nombres,
      apellidos: u.apellidos ?? '',
      dni: u.dni ?? '',
      celular: u.celular ?? '',
      nivel: u.nivel ?? null,
      rol: u.rol,
      estado: u.estado,
      usuario: u.usuario,
      password: '',
    });
    // Los campos inician bloqueados / deshabilitados
    this.form.disable();
    this.modoEdicion.set(false);
  }

  habilitarEdicion(): void {
    this.modoEdicion.set(true);
    this.form.enable();
  }

  async seleccionarPestana(p: 'datos' | 'examenes'): Promise<void> {
    this.pestanaActiva.set(p);

    // Solo se llama al servicio al dar clic en la pestaña de exámenes,
    // y si ya se tiene cargado y nuevamente se da clic ya NO se llama a la API.
    if (p === 'examenes' && !this.examenesCargados() && !this.cargandoExamenes()) {
      await this.cargarExamenesDocente();
    }
  }

  async cargarExamenesDocente(): Promise<void> {
    const id = this.usuario()?.id || this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.cargandoExamenes.set(true);
    this.errorExamenes.set(null);

    try {
      const items = await this.asignacionSvc.listarDetallePorDocente(id);
      this.examenes.set(items);
      this.examenesCargados.set(true);
    } catch (e) {
      this.errorExamenes.set((e as Error).message || 'No se pudieron cargar los exámenes asignados.');
    } finally {
      this.cargandoExamenes.set(false);
    }
  }

  abrirModalAgregarExamen(): void {
    this.modalAgregarExamenAbierto.set(true);
    this.busquedaExamen.set('');
    void this.cargarExamenesDisponibles();
  }

  cerrarModalAgregarExamen(): void {
    this.modalAgregarExamenAbierto.set(false);
  }

  async cargarExamenesDisponibles(): Promise<void> {
    this.cargandoDisponibles.set(true);
    this.errorDisponibles.set(null);
    try {
      const res = await this.examenSvc.listar({ estado: 'publicado', pageSize: 100 });
      const asignadosIds = new Set(this.examenes().map((e) => e.examenId));
      const noAsignados = (res.items || []).filter((e) => !asignadosIds.has(e.id));
      this.examenesDisponibles.set(noAsignados);
    } catch {
      this.errorDisponibles.set('No se pudieron consultar los exámenes disponibles.');
    } finally {
      this.cargandoDisponibles.set(false);
    }
  }

  async asignarExamenADocente(examen: Examen): Promise<void> {
    const usuarioId = this.usuario()?.id || this.route.snapshot.paramMap.get('id');
    if (!usuarioId) return;

    this.asignandoExamenId.set(examen.id);
    try {
      await this.asignacionSvc.asignar(usuarioId, examen.id);
      this.alertService.showInfo({
        titulo: 'Examen Asignado',
        mensaje: `El examen "${examen.nombre}" fue asignado con éxito a este docente.`,
        textoConfirmar: 'Entendido',
      });
      // Recargar exámenes del docente
      await this.cargarExamenesDocente();
      // Remover de la lista disponible en el modal
      this.examenesDisponibles.update((list) => list.filter((e) => e.id !== examen.id));
    } catch (e) {
      this.alertService.showError({
        titulo: 'Error de Asignación',
        mensaje: (e as Error).message || 'No se pudo asignar el examen al docente.',
      });
    } finally {
      this.asignandoExamenId.set(null);
    }
  }

  quitarExamen(ex: ExamenAsignadoDetalle): void {
    const usuarioId = this.usuario()?.id || this.route.snapshot.paramMap.get('id');
    if (!usuarioId) return;

    this.alertService.showConfirm({
      titulo: '¿Retirar examen asignado?',
      mensaje: `¿Estás seguro de quitar el examen "${ex.titulo}" asignado a este docente? El docente ya no tendrá acceso a esta evaluación.`,
      etiqueta: 'Asignación',
      subEtiqueta: 'Quitar Examen',
      textoConfirmar: 'Sí, quitar',
      textoCancelar: 'Cancelar',
      onConfirm: async () => {
        this.alertService.showLoading('Retirando examen', 'Actualizando registros...');
        try {
          await this.asignacionSvc.retirar(usuarioId, ex.examenId);
          await this.cargarExamenesDocente();
          this.alertService.showInfo({
            titulo: 'Examen retirado',
            mensaje: `El examen "${ex.titulo}" fue retirado exitosamente de este docente.`,
            textoConfirmar: 'Entendido',
          });
        } catch (e) {
          this.alertService.showError({
            titulo: 'Error al retirar',
            mensaje: (e as Error).message || 'No se pudo retirar el examen del docente.',
          });
        }
      },
    });
  }

  cancelarEdicion(): void {
    const u = this.usuario();
    if (u) {
      this.poblarFormulario(u);
    } else {
      this.form.disable();
      this.modoEdicion.set(false);
    }
  }

  async guardar(): Promise<void> {
    const u = this.usuario();
    if (!u) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.alertService.showError({
        titulo: 'Formulario incompleto',
        mensaje: 'Por favor completa todos los campos requeridos (Nombres, Celular de 9 dígitos y Usuario).',
      });
      return;
    }

    const v = this.form.getRawValue();

    if (v.password && v.password.trim().length > 0 && v.password.trim().length < 4) {
      this.alertService.showError({
        titulo: 'Contraseña muy corta',
        mensaje: 'La nueva contraseña debe tener al menos 4 caracteres.',
      });
      return;
    }

    this.guardando.set(true);
    this.alertService.showLoading('Guardando cambios', 'Actualizando datos del usuario...');

    try {
      const datosActualizar = {
        usuarioId: u.id,
        nombres: v.nombres.trim(),
        apellidos: v.apellidos?.trim() || null,
        dni: v.dni?.trim() || null,
        nivel: (v.nivel || null) as Nivel | null,
        estado: v.estado as EstadoUsuario,
        usuario: v.usuario.trim(),
        ...(v.password && v.password.trim().length >= 4 ? { password: v.password.trim() } : {}),
      };

      const actualizado = await this.svc.actualizar(datosActualizar);

      this.usuario.set(actualizado);
      this.poblarFormulario(actualizado);
      this.alertService.close();
      this.alertService.showInfo({
        titulo: 'Usuario actualizado',
        mensaje: 'Los datos del usuario han sido guardados correctamente.',
      });
    } catch (e) {
      this.alertService.close();
      this.alertService.showError({
        titulo: 'Error al guardar',
        mensaje: (e as Error).message || 'No se pudieron actualizar los datos del usuario.',
      });
    } finally {
      this.guardando.set(false);
    }
  }
}
