import { auth, db, FieldValue, storage } from "../../../platform/firebase";
import { DomainError } from "../../../shared/kernel/domain/errors";
import type { Actor } from "../../../shared/kernel/domain/types";

export interface ResultadoReset {
  completado: boolean;
  fecha: string;
  adminConservado: string;
}

export class SistemaService {
  async resetear(actor: Actor): Promise<ResultadoReset> {
    if (actor.rol !== "admin") {
      throw DomainError.forbidden("Solo los administradores pueden resetear el sistema");
    }

    // 1. Borrar colecciones completas en Firestore (con subcolecciones de forma recursiva)
    try {
      await db.recursiveDelete(db.collection("examenes"));
    } catch (err) {
      console.warn("[SistemaService] Aviso al limpiar examenes:", err);
    }

    try {
      await db.recursiveDelete(db.collection("intentos"));
    } catch (err) {
      console.warn("[SistemaService] Aviso al limpiar intentos:", err);
    }

    try {
      await db.recursiveDelete(db.collection("asignaciones"));
    } catch (err) {
      console.warn("[SistemaService] Aviso al limpiar asignaciones:", err);
    }

    try {
      await db.recursiveDelete(db.collection("intentosRanking"));
    } catch (err) {
      console.warn("[SistemaService] Aviso al limpiar intentosRanking:", err);
    }

    // 2. Limpiar usuarios en Firestore conservando al admin
    try {
      const usuariosSnap = await db.collection("usuarios").get();
      for (const doc of usuariosSnap.docs) {
        const data = doc.data();
        if (data.rol === "admin" || doc.id === actor.usuarioId) {
          continue;
        }
        await db.recursiveDelete(doc.ref);
      }
    } catch (err) {
      console.warn("[SistemaService] Aviso al limpiar usuarios en Firestore:", err);
    }

    // 3. Limpiar usuarios en Firebase Authentication conservando al admin
    try {
      let nextPageToken: string | undefined = undefined;
      do {
        const listUsersResult = await auth.listUsers(1000, nextPageToken);
        for (const user of listUsersResult.users) {
          if (user.uid === actor.uid) {
            continue;
          }
          if (user.customClaims?.rol === "admin") {
            continue;
          }
          await auth.deleteUser(user.uid);
        }
        nextPageToken = listUsersResult.pageToken;
      } while (nextPageToken);
    } catch (err) {
      console.warn("[SistemaService] Aviso al limpiar usuarios en Auth:", err);
    }

    // 4. Limpiar archivos adjuntos de exámenes en Firebase Storage
    try {
      const bucketName =
        process.env.STORAGE_BUCKET ||
        (process.env.GCLOUD_PROJECT ? `${process.env.GCLOUD_PROJECT}.firebasestorage.app` : undefined);
      const bucket = bucketName ? storage.bucket(bucketName) : storage.bucket();
      await bucket.deleteFiles({ prefix: "examenes/" });
    } catch (err) {
      console.warn("[SistemaService] Aviso al limpiar Storage:", err);
    }

    // 5. Restablecer contadores en Firestore
    try {
      const contadoresSnap = await db.collection("contadores").get();
      for (const doc of contadoresSnap.docs) {
        if (doc.id.startsWith("USR-")) {
          // El contador del usuario admin se mantiene en 1
          await doc.ref.set(
            { id: doc.id, valor: 1, fechaModificacion: FieldValue.serverTimestamp() },
            { merge: true },
          );
        } else {
          // Eliminar otros contadores (EXM, PRE, MOD, INT, etc.) para empezar desde 0001
          await doc.ref.delete();
        }
      }
    } catch (err) {
      console.warn("[SistemaService] Aviso al reiniciar contadores:", err);
    }

    return {
      completado: true,
      fecha: new Date().toISOString(),
      adminConservado: actor.usuarioId,
    };
  }
}
