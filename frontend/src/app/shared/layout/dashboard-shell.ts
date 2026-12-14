import { Component, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth';

export interface NavItem {
  label: string;
  href: string;
  exact?: boolean;
}

@Component({
  selector: 'app-dashboard-shell',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './dashboard-shell.html',
})
export class DashboardShell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly titulo = input<string>('');
  readonly nav = input<NavItem[]>([]);

  nombreUsuario(): string {
    const p = this.auth.perfil();
    return p ? `${p.nombres} ${p.apellidos ?? ''}`.trim() : '';
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/']);
  }
}
