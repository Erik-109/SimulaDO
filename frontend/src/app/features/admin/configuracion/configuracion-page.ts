import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth';
import { AlertService } from '../../../core/services/alert';

@Component({
  selector: 'app-configuracion-page',
  imports: [ReactiveFormsModule],
  templateUrl: './configuracion-page.html',
})
export class ConfiguracionPage {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly alertService = inject(AlertService);

  readonly perfil = this.auth.perfil;
  readonly cargando = signal(false);
  readonly msg = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    passwordActual: ['', Validators.required],
    nuevoUsuario: [''],
    nuevaPassword: [''],
  });

  nombre(): string {
    const p = this.perfil();
    return p ? `${p.nombres} ${p.apellidos ?? ''}`.trim() : '—';
  }

  async guardar(): Promise<void> {
    this.msg.set(null);
    this.error.set(null);
    const v = this.form.getRawValue();
    if (!v.passwordActual) {
      this.error.set('Ingresa tu contraseña actual para confirmar los cambios');
      return;
    }
    if (!v.nuevoUsuario && !v.nuevaPassword) {
      this.error.set('Indica un nuevo usuario o una nueva contraseña');
      return;
    }
    this.cargando.set(true);
    
    this.alertService.showConfirm({
      titulo: '¿Actualizar credenciales?',
      mensaje: 'Estás a punto de modificar tu acceso. Deberás volver a iniciar sesión.',
      textoConfirmar: 'Sí, modificar',
      textoCancelar: 'Cancelar',
      onConfirm: async () => {
        this.alertService.showLoading('Actualizando datos', 'Verificando y guardando tus nuevas credenciales...');
        try {
          await this.auth.cambiarCredenciales(v.passwordActual, {
            usuario: v.nuevoUsuario || undefined,
            password: v.nuevaPassword || undefined,
          });
          this.alertService.showInfo({
            titulo: 'Credenciales actualizadas',
            mensaje: 'Se han guardado tus datos. Vuelve a iniciar sesión si cambió tu usuario.',
            textoConfirmar: 'Entendido'
          });
          this.msg.set('Credenciales actualizadas. Vuelve a iniciar sesión si cambió tu usuario.');
          this.form.reset();
        } catch {
          this.alertService.showError({
            titulo: 'Error de Seguridad',
            mensaje: 'No se pudieron actualizar las credenciales. Es posible que tu contraseña actual sea incorrecta o el nuevo usuario ya esté en uso.'
          });
          this.error.set('No se pudieron actualizar las credenciales (contraseña actual incorrecta o usuario en uso)');
        } finally {
          this.cargando.set(false);
        }
      },
      onCancel: () => {
        this.cargando.set(false);
      }
    });
  }
}
