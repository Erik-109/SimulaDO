import { Injectable } from '@angular/core';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth, call } from '../firebase/firebase';

export interface ResultadoReset {
  completado: boolean;
  fecha: string;
  adminConservado: string;
}

@Injectable({ providedIn: 'root' })
export class SistemaService {
  /**
   * Reautentica con la contraseña del administrador e invoca la Cloud Function para limpiar
   * exámenes, asignaciones, intentos, Storage y cuentas docentes.
   */
  async resetearSistema(passwordConfirmacion: string): Promise<ResultadoReset> {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('No se encontró una sesión activa de administrador.');
    }

    // 1. Validar la contraseña del admin mediante reautenticación oficial en Firebase Auth
    const credential = EmailAuthProvider.credential(user.email, passwordConfirmacion);
    await reauthenticateWithCredential(user, credential);

    // 2. Invocar la Cloud Function encargada de la purga
    return await call<Record<string, never>, ResultadoReset>('sistemaResetear', {});
  }
}
