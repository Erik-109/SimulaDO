import { db } from "../../../platform/firebase";
import { auditCreate, auditSoftDelete } from "../../../shared/infrastructure/audit-fields";
import { nextId } from "../../../shared/infrastructure/id-generator";
import type { Asignacion, AsignacionRepository, DetalleOmisionAsignacion, ResultadoAsignarMasivo } from "../domain/asignacion";

const COL = "asignaciones";

export class AsignacionFirestoreRepository implements AsignacionRepository {
  nextId(): Promise<string> {
    return nextId("ASG");
  }

  private async findActivaByUsuarioExamen(usuarioId: string, examenId: string): Promise<Asignacion | null> {
    const snap = await db
      .collection(COL)
      .where("usuarioId", "==", usuarioId)
      .where("examenId", "==", examenId)
      .where("estado", "==", "asignado")
      .where("eliminado", "==", false)
      .limit(1)
      .get();
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, examenId, usuarioId, estado: "asignado" };
  }

  async findActiva(usuarioId: string, examenId: string): Promise<{ id: string } | null> {
    const asg = await this.findActivaByUsuarioExamen(usuarioId, examenId);
    return asg ? { id: asg.id } : null;
  }

  async listarActivas(usuarioId: string): Promise<{ id: string; examenId: string }[]> {
    const snap = await db
      .collection(COL)
      .where("usuarioId", "==", usuarioId)
      .where("estado", "==", "asignado")
      .where("eliminado", "==", false)
      .get();
    return snap.docs.map((d) => ({ id: d.id, examenId: d.get("examenId") }));
  }

  async listarPorDocente(usuarioId: string): Promise<Asignacion[]> {
    const snap = await db
      .collection(COL)
      .where("usuarioId", "==", usuarioId)
      .where("eliminado", "==", false)
      .get();
    return snap.docs.map((d) => ({
      id: d.id,
      examenId: d.get("examenId"),
      usuarioId: d.get("usuarioId"),
      estado: d.get("estado"),
    }));
  }

  async contarActivasPorExamen(examenId: string): Promise<number> {
    const snap = await db
      .collection(COL)
      .where("examenId", "==", examenId)
      .where("estado", "==", "asignado")
      .where("eliminado", "==", false)
      .count()
      .get();
    return snap.data().count;
  }

  async asignar(usuarioId: string, examenId: string, actorId: string): Promise<Asignacion> {
    const existente = await this.findActivaByUsuarioExamen(usuarioId, examenId);
    if (existente) return existente;
    const id = await this.nextId();
    await db.collection(COL).doc(id).set({
      id,
      usuarioId,
      examenId,
      estado: "asignado",
      ...auditCreate(actorId),
    });
    return { id, usuarioId, examenId, estado: "asignado" };
  }

  async asignarMasivo(
    usuarioIds: string[],
    examenIds: string[],
    actorId: string,
  ): Promise<ResultadoAsignarMasivo> {
    let creadas = 0;
    let omitidas = 0;
    const omitidasDetalle: DetalleOmisionAsignacion[] = [];
    for (const usuarioId of usuarioIds) {
      for (const examenId of examenIds) {
        const existente = await this.findActivaByUsuarioExamen(usuarioId, examenId);
        if (existente) {
          omitidas += 1;
          omitidasDetalle.push({ usuarioId, examenId, motivo: "ya_asignado" });
          continue;
        }
        await this.asignar(usuarioId, examenId, actorId);
        creadas += 1;
      }
    }
    return { creadas, omitidas, omitidasDetalle };
  }

  async retirar(usuarioId: string, examenId: string, actorId: string): Promise<void> {
    const asg = await this.findActivaByUsuarioExamen(usuarioId, examenId);
    if (!asg) return;
    await db.collection(COL).doc(asg.id).set(auditSoftDelete(actorId), { merge: true });
  }
}
