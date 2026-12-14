import { auth } from "../../../platform/firebase";
import type { Rol } from "../../../shared/kernel/domain/types";
import type { IdentityProvider } from "../domain/identity-provider";

/** Implementación del puerto IdentityProvider sobre Firebase Auth. */
export class FirebaseIdentityProvider implements IdentityProvider {
  async crear(email: string, password: string, rol: Rol, usuarioId: string): Promise<{ uid: string }> {
    const user = await auth.createUser({ email, password });
    await auth.setCustomUserClaims(user.uid, { rol, usuarioId });
    return { uid: user.uid };
  }

  async actualizarPassword(uid: string, password: string): Promise<void> {
    await auth.updateUser(uid, { password });
  }

  async actualizarEmail(uid: string, email: string): Promise<void> {
    await auth.updateUser(uid, { email });
  }

  async actualizarClaimRol(uid: string, rol: Rol): Promise<void> {
    await auth.setCustomUserClaims(uid, { rol });
  }

  async setDeshabilitado(uid: string, deshabilitado: boolean): Promise<void> {
    if (!uid) return;
    await auth.updateUser(uid, { disabled: deshabilitado });
  }

  async sincronizarUsuario(email: string, password?: string, rol?: Rol, usuarioId?: string): Promise<{ uid: string }> {
    try {
      const user = await auth.getUserByEmail(email);
      const updates: { password?: string; disabled?: boolean } = {};
      if (password && password.trim().length > 0) updates.password = password;
      if (Object.keys(updates).length > 0) {
        await auth.updateUser(user.uid, updates);
      }
      if (rol || usuarioId) {
        await auth.setCustomUserClaims(user.uid, {
          ...(rol ? { rol } : {}),
          ...(usuarioId ? { usuarioId } : {}),
        });
      }
      return { uid: user.uid };
    } catch (err: unknown) {
      const error = err as { code?: string };
      if (error.code === "auth/user-not-found") {
        const user = await auth.createUser({
          email,
          ...(password && password.trim().length > 0 ? { password } : { password: "Password123*" }),
        });
        if (rol || usuarioId) {
          await auth.setCustomUserClaims(user.uid, {
            ...(rol ? { rol } : {}),
            ...(usuarioId ? { usuarioId } : {}),
          });
        }
        return { uid: user.uid };
      }
      throw err;
    }
  }
}
