import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UsuariosService } from '../../../core/services/usuarios';
import { AlertService } from '../../../core/services/alert';
import type { EstadoUsuario, Nivel, Rol, Usuario } from '../../../core/models/models';
import { ModalComponent } from '../../../shared/ui/modal';
import { badgeClass, estadoUsuarioVariant } from '../../../shared/utils/format';

@Component({
  selector: 'app-usuario-list-page',
  imports: [ReactiveFormsModule, ModalComponent, RouterLink],
  templateUrl: './usuario-list-page.html',
})
export class UsuarioListPage {
  private readonly svc = inject(UsuariosService);
  private readonly fb = inject(FormBuilder);
  private readonly alertService = inject(AlertService);

  readonly items = signal<Usuario[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly open = signal(false);
  readonly formEdicion = signal(false);
  private editandoId = '';

  // Paginación
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly totalFiltrados = signal(0);
  readonly totalPages = signal(1);

  // Estadísticas globales del sistema provistas por el backend
  readonly stats = signal({ todos: 0, admins: 0, docentes: 0, inactivos: 0 });

  get total() { return this.stats().todos; }
  get docentes() { return this.stats().docentes; }
  get admins() { return this.stats().admins; }
  get inactivos() { return this.stats().inactivos; }

  get inicioRegistro() {
    return this.totalFiltrados() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1;
  }
  get finRegistro() {
    return Math.min(this.page() * this.pageSize(), this.totalFiltrados());
  }

  // Filtros borradores (enlazados a los controles de la UI)
  readonly textoFiltro = signal('');
  readonly rolFiltro = signal<string>('todos');
  readonly estadoFiltro = signal<string>('todos');

  // Filtros confirmados y aplicados
  readonly filtroAplicado = signal<{ texto: string; rol: string; estado: string }>({
    texto: '',
    rol: 'todos',
    estado: 'todos',
  });

  protected readonly badgeClass = badgeClass;
  protected readonly estadoUsuarioVariant = estadoUsuarioVariant;

  readonly form = this.fb.nonNullable.group({
    nombres: ['', Validators.required],
    apellidos: [''],
    dni: [''],
    celular: ['', [Validators.required, Validators.pattern(/^9\d{8}$/)]],
    nivel: [''],
    rol: ['docente' as Rol],
    usuario: [''],
    password: [''],
  });

  constructor() {
    void this.cargar();
  }

  buscar(): void {
    this.filtroAplicado.set({
      texto: this.textoFiltro().trim(),
      rol: this.rolFiltro(),
      estado: this.estadoFiltro(),
    });
    this.page.set(1);
    void this.cargar();
  }

  limpiarFiltros(): void {
    this.textoFiltro.set('');
    this.rolFiltro.set('todos');
    this.estadoFiltro.set('todos');
    this.filtroAplicado.set({ texto: '', rol: 'todos', estado: 'todos' });
    this.page.set(1);
    void this.cargar();
  }

  cambiarPagina(p: number): void {
    if (p < 1 || p > this.totalPages() || p === this.page()) return;
    this.page.set(p);
    void this.cargar();
  }

  hayFiltrosActivos(): boolean {
    const f = this.filtroAplicado();
    return f.texto.length > 0 || f.rol !== 'todos' || f.estado !== 'todos';
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      const f = this.filtroAplicado();
      const res = await this.svc.listar({
        page: this.page(),
        pageSize: this.pageSize(),
        texto: f.texto || undefined,
        rol: f.rol !== 'todos' ? (f.rol as Rol) : undefined,
        estado: f.estado !== 'todos' ? (f.estado as EstadoUsuario) : undefined,
      });
      this.items.set(res.items);
      this.totalFiltrados.set(res.total ?? res.items.length);
      this.totalPages.set(res.totalPages ?? 1);
      if (res.stats && typeof res.stats.todos === 'number') {
        this.stats.set(res.stats);
      } else if (res.items) {
        this.stats.set({
          todos: res.total ?? res.items.length,
          admins: res.items.filter((u) => u.rol === 'admin').length,
          docentes: res.items.filter((u) => u.rol === 'docente').length,
          inactivos: res.items.filter((u) => u.estado === 'inactivo').length,
        });
      }
      this.error.set(null);
    } catch {
      this.error.set('No se pudieron cargar los usuarios');
    } finally {
      this.cargando.set(false);
    }
  }

  abrirNuevo(): void {
    this.editandoId = '';
    this.formEdicion.set(false);
    this.form.reset({ rol: 'docente' });
    this.open.set(true);
  }

  abrirEditar(u: Usuario): void {
    this.editandoId = u.id;
    this.formEdicion.set(true);
    this.form.reset({
      nombres: u.nombres,
      apellidos: u.apellidos ?? '',
      dni: u.dni ?? '',
      celular: u.celular ?? '',
      nivel: u.nivel ?? '',
      rol: u.rol,
      usuario: u.usuario,
      password: '',
    });
    this.open.set(true);
  }

  async guardar(): Promise<void> {
    this.error.set(null);
    const v = this.form.getRawValue();
    
    this.alertService.showLoading(
      this.editandoId ? 'Actualizando usuario' : 'Creando usuario',
      'Enviando datos al servidor...'
    );
    
    try {
      if (this.editandoId) {
        if (!v.usuario || v.usuario.trim().length === 0) {
          this.alertService.close();
          this.alertService.showError({ titulo: 'Usuario requerido', mensaje: 'El campo de usuario no puede quedar vacío.' });
          return;
        }
        if (v.password && v.password.trim().length > 0 && v.password.length < 4) {
          this.alertService.close();
          this.alertService.showError({ titulo: 'Contraseña muy corta', mensaje: 'La nueva contraseña debe tener al menos 4 caracteres.' });
          return;
        }
        await this.svc.actualizar({
          usuarioId: this.editandoId,
          nombres: v.nombres,
          apellidos: v.apellidos || null,
          dni: v.dni || null,
          nivel: (v.nivel || null) as Nivel | null,
          usuario: v.usuario.trim(),
          ...(v.password && v.password.trim().length >= 4 ? { password: v.password } : {}),
        });
      } else {
        await this.svc.crear({
          nombres: v.nombres,
          apellidos: v.apellidos || null,
          dni: v.dni || null,
          celular: v.celular,
          nivel: (v.nivel || null) as Nivel | null,
          rol: v.rol,
          usuario: v.usuario || v.celular,
          password: v.password,
        });
      }
      this.open.set(false);
      await this.cargar();
      this.alertService.close();
    } catch {
      this.alertService.close();
      this.error.set('Datos inválidos: revisa nombres, celular (9 dígitos, inicia en 9) y contraseña (mín. 4)');
    }
  }

  eliminar(u: Usuario): void {
    this.alertService.showConfirm({
      titulo: '¿Eliminar usuario?',
      mensaje: `Estás a punto de eliminar a ${u.nombres}. Esta acción no se puede deshacer.`,
      etiqueta: 'Peligro',
      subEtiqueta: 'Eliminación',
      textoConfirmar: 'Sí, eliminar',
      textoCancelar: 'Cancelar',
      onConfirm: async () => {
        this.alertService.showLoading('Eliminando', 'Borrando datos del servidor...');
        try {
          await this.svc.eliminar(u.id);
          await this.cargar();
          this.alertService.close();
        } catch (e) {
          this.alertService.showError({ titulo: 'Error', mensaje: 'No se pudo eliminar al usuario.' });
        }
      }
    });
  }
}
