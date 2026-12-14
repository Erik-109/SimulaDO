import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';
import type { Rol } from '../models/models';

function rutaPorRol(rol: Rol): string {
  return rol === 'admin' ? '/admin' : '/docente';
}

export const authGuard: CanActivateFn = async () => {
  const authSvc = inject(AuthService);
  const router = inject(Router);
  await authSvc.listo;
  const perfil = authSvc.perfil();
  if (!perfil) return router.createUrlTree(['/login']);
  return true;
};

export const roleGuard = (rol: Rol): CanActivateFn => async () => {
  const authSvc = inject(AuthService);
  const router = inject(Router);
  await authSvc.listo;
  const perfil = authSvc.perfil();
  if (!perfil) return router.createUrlTree(['/login']);
  if (perfil.rol !== rol) return router.createUrlTree([rutaPorRol(perfil.rol)]);
  return true;
};
