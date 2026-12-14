import { Routes } from '@angular/router';
import { roleGuard } from './core/guards/auth-guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/landing/landing-page').then((m) => m.LandingPage),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'admin',
    canActivate: [roleGuard('admin')],
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: 'docente',
    canActivate: [roleGuard('docente')],
    loadChildren: () => import('./features/docente/docente.routes').then((m) => m.DOCENTE_ROUTES),
  },
  { path: '**', redirectTo: '' },
];
