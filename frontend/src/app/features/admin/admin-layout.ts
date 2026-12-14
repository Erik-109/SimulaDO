import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map, startWith, tap } from 'rxjs';
import { type NavItem } from '../../shared/layout/dashboard-shell';
import { AuthService } from '../../core/services/auth';

const NAV: NavItem[] = [
  { label: 'Dashboard', href: '/admin', exact: true },
  { label: 'Exámenes', href: '/admin/examenes' },
  { label: 'Extractor PDF', href: '/admin/extractor-pdf' },
  { label: 'Usuarios', href: '/admin/usuarios' },
  { label: 'Asignación', href: '/admin/asignacion' },
  { label: 'Reportes', href: '/admin/reportes' },
  { label: 'Configuración', href: '/admin/configuracion' },
  { label: 'Reseteo', href: '/admin/reseteo' },
];

const TITULOS: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/examenes': 'Exámenes',
  '/admin/extractor-pdf': 'Extractor de Exámenes PDF',
  '/admin/usuarios': 'Usuarios',
  '/admin/asignacion/masiva': 'Asignación Masiva de Exámenes',
  '/admin/asignacion': 'Asignación de exámenes',
  '/admin/reportes': 'Reportes',
  '/admin/configuracion': 'Configuración',
  '/admin/reseteo': 'Reseteo del Sistema',
};

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
})
export class AdminLayout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly nav = NAV;
  readonly sidebarAbierto = signal(false);

  readonly titulo = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      tap(() => this.sidebarAbierto.set(false)),
      map((e) => this.tituloDe(e.urlAfterRedirects)),
      startWith(this.tituloDe(this.router.url)),
    ),
    { initialValue: 'Panel de administración' },
  );

  toggleSidebar(): void {
    this.sidebarAbierto.update((v) => !v);
  }

  cerrarSidebar(): void {
    this.sidebarAbierto.set(false);
  }

  nombreUsuario(): string {
    const p = this.auth.perfil();
    return p ? `${p.nombres} ${p.apellidos ?? ''}`.trim() : '';
  }

  async logout(): Promise<void> {
    this.cerrarSidebar();
    await this.auth.logout();
    await this.router.navigate(['/']);
  }

  private tituloDe(url: string): string {
    if (TITULOS[url]) return TITULOS[url];
    const match = Object.keys(TITULOS).find((k) => k !== '/admin' && url.startsWith(k));
    return match ? TITULOS[match] : 'Panel de administración';
  }
}
