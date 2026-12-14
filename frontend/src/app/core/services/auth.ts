import { Injectable, signal } from '@angular/core';
import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { auth, call, emailInterno } from '../firebase/firebase';
import type { Perfil } from '../models/models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _perfil = signal<Perfil | null>(null);
  private readonly _cargando = signal(true);
  private resolverListo!: () => void;

  readonly perfil = this._perfil.asReadonly();
  readonly cargando = this._cargando.asReadonly();
  /** Resuelve cuando se determinó el estado inicial de sesión. */
  readonly listo: Promise<void> = new Promise((resolve) => {
    this.resolverListo = resolve;
  });

  constructor() {
    onAuthStateChanged(auth, async (u) => {
      if (u) {
        try {
          this._perfil.set(await call<Record<string, never>, Perfil>('authMe', {}));
        } catch {
          await signOut(auth);
          this._perfil.set(null);
        }
      } else {
        this._perfil.set(null);
      }
      this._cargando.set(false);
      this.resolverListo?.();
    });
  }

  async login(usuario: string, password: string): Promise<Perfil> {
    await signInWithEmailAndPassword(auth, emailInterno(usuario), password);
    const perfil = await call<Record<string, never>, Perfil>('authMe', {});
    this._perfil.set(perfil);
    return perfil;
  }

  async logout(): Promise<void> {
    await signOut(auth);
  }

  async cambiarCredenciales(
    passwordActual: string,
    cambios: { usuario?: string; password?: string },
  ): Promise<Perfil> {
    const user = auth.currentUser;
    if (!user?.email) throw new Error('Sesión no válida');
    const credential = EmailAuthProvider.credential(user.email, passwordActual);
    await reauthenticateWithCredential(user, credential);
    const perfil = await call<{ usuario?: string; password?: string }, Perfil>(
      'authCambiarCredencialesAdmin',
      cambios,
    );
    this._perfil.set(perfil);
    return perfil;
  }
}
