import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { SistemaService } from '../../../core/services/sistema';
import { AlertService } from '../../../core/services/alert';

@Component({
  selector: 'app-reseteo-page',
  imports: [ReactiveFormsModule],
  templateUrl: './reseteo-page.html',
})
export class ReseteoPage {
  private readonly fb = inject(FormBuilder);
  private readonly sistemaService = inject(SistemaService);
  private readonly alertService = inject(AlertService);

  readonly enviando = signal(false);
  readonly mostrarPassword = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(4)]],
  });

  async solicitarReseteo(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { password } = this.form.getRawValue();
    this.error.set(null);

    // Modal de confirmación y advertencia explícita
    this.alertService.showConfirm({
      titulo: '¿Restablecer el sistema a cero?',
      mensaje:
        'Esta acción es completamente IRREVERSIBLE. Se eliminarán todos los exámenes, preguntas, respuestas, archivos de Storage y cuentas de docentes. Solo se mantendrá tu cuenta de Administrador. ¿Estás seguro de continuar?',
      textoConfirmar: 'Sí, restablecer todo',
      textoCancelar: 'Cancelar',
      onConfirm: async () => {
        this.enviando.set(true);
        this.alertService.showLoading(
          'Restableciendo sistema',
          'Limpiando base de datos, cuentas de docentes y archivos en Storage...',
        );

        try {
          await this.sistemaService.resetearSistema(password);
          this.alertService.showInfo({
            titulo: 'Sistema limpio y listo',
            mensaje:
              'Se han eliminado con éxito todos los datos de prueba (exámenes, archivos y docentes). La plataforma ha quedado lista para comenzar de cero.',
            textoConfirmar: 'Entendido',
          });
          this.form.reset();
        } catch (err: unknown) {
          const mensajeErr =
            err instanceof Error &&
            (err.message.includes('auth/invalid-credential') ||
              err.message.includes('auth/wrong-password'))
              ? 'La contraseña ingresada es incorrecta. No se realizaron cambios en el sistema.'
              : 'No se pudo completar el reseteo. Verifica tus credenciales e intenta nuevamente.';

          this.error.set(mensajeErr);
          this.alertService.showError({
            titulo: 'Error de Autorización',
            mensaje: mensajeErr,
          });
        } finally {
          this.enviando.set(false);
        }
      },
    });
  }
}
