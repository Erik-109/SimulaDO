import type { Rol } from "../../../shared/kernel/domain/types";

/** Puerto de identidad (Firebase Auth). Implementado en infrastructure. */
export interface IdentityProvider {
  crear(email: string, password: string, rol: Rol, usuarioId: string): Promise<{ uid: string }>;
  actualizarPassword(uid: string, password: string): Promise<void>;
  actualizarEmail(uid: string, email: string): Promise<void>;
  actualizarClaimRol(uid: string, rol: Rol): Promise<void>;
  setDeshabilitado(uid: string, deshabilitado: boolean): Promise<void>;
  sincronizarUsuario(email: string, password?: string, rol?: Rol, usuarioId?: string): Promise<{ uid: string }>;
}

export function emailInterno(usuario: string): string {
  const limpio = usuario.trim().toLowerCase().replace(/\s+/g, "");
  return `${limpio}@examen-docente.app`;
}
