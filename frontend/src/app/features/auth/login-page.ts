import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth';
import { AlertService } from '../../core/services/alert';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login-page.html',
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly alertService = inject(AlertService);

  readonly error = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly mostrarPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    usuario: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(4)]],
  });

  constructor() {
    void this.auth.listo.then(() => {
      const p = this.auth.perfil();
      if (p) void this.router.navigate([p.rol === 'admin' ? '/admin' : '/docente']);
    });
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.alertService.showLoading('Iniciando sesión', 'Verificando credenciales...');
    
    try {
      const { usuario, password } = this.form.getRawValue();
      const perfil = await this.auth.login(usuario, password);
      this.alertService.close();
      await this.router.navigate([perfil.rol === 'admin' ? '/admin' : '/docente']);
    } catch {
      this.alertService.close();
      this.error.set('Usuario o contraseña inválidos');
    } finally {
      this.enviando.set(false);
      this.alertService.close();
    }
  }
}
