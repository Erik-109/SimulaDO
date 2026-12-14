import { db } from "../../../platform/firebase";
import { auditCreate, auditUpdate } from "../../../shared/infrastructure/audit-fields";
import { nextId } from "../../../shared/infrastructure/id-generator";
import type { IntentoProps, Respuesta, ResultadoCalculado } from "../domain/intento";
import type { IntentoRepository } from "../domain/intento-repository";

const COL = "intentos";

function toDomain(id: string, d: FirebaseFirestore.DocumentData): IntentoProps {
  return {
    id,
    usuarioId: d.usuarioId,
    examenId: d.examenId,
    asignacionId: d.asignacionId,
    numeroIntento: d.numeroIntento,
    estado: d.estado,
    fechaInicio: d.fechaInicio?.toDate?.() ?? new Date(d.fechaInicio),
    tiempoLimite: d.tiempoLimite?.toDate?.() ?? new Date(d.tiempoLimite),
    fechaFin: d.fechaFin ? (d.fechaFin.toDate?.() ?? new Date(d.fechaFin)) : null,
    motivoFin: d.motivoFin ?? null,
    puntaje: d.puntaje ?? 0,
    correctas: d.correctas ?? 0,
    incorrectas: d.incorrectas ?? 0,
    noRespondidas: d.noRespondidas ?? 0,
  };
}

export class IntentoFirestoreRepository implements IntentoRepository {
  nextId(): Promise<string> {
    return nextId("INT");
  }

  async findById(id: string): Promise<IntentoProps | null> {
    const snap = await db.collection(COL).doc(id).get();
    if (!snap.exists) return null;
    return toDomain(snap.id, snap.data() as FirebaseFirestore.DocumentData);
  }

  async findEnProceso(usuarioId: string, examenId: string): Promise<IntentoProps | null> {
    const snap = await db
      .collection(COL)
      .where("usuarioId", "==", usuarioId)
      .where("examenId", "==", examenId)
      .where("estado", "==", "enProceso")
      .limit(1)
      .get();
    if (snap.empty) return null;
    return toDomain(snap.docs[0].id, snap.docs[0].data());
  }

  async listarPorUsuario(usuarioId: string): Promise<IntentoProps[]> {
    const snap = await db
      .collection(COL)
      .where("usuarioId", "==", usuarioId)
      .where("eliminado", "==", false)
      .orderBy("numeroIntento", "asc")
      .get();
    return snap.docs.map((d) => toDomain(d.id, d.data()));
  }

  async contarIntentos(usuarioId: string, examenId: string): Promise<number> {
    const snap = await db
      .collection(COL)
      .where("usuarioId", "==", usuarioId)
      .where("examenId", "==", examenId)
      .count()
      .get();
    return snap.data().count;
  }

  async crear(props: IntentoProps, actorId: string): Promise<IntentoProps> {
    const doc = { ...props, ...auditCreate(actorId) };
    await db.collection(COL).doc(props.id).set(doc);
    return props;
  }

  async guardarRespuesta(intentoId: string, respuesta: Respuesta, actorId: string): Promise<void> {
    const ref = db.collection(COL).doc(intentoId).collection("respuestas").doc(respuesta.preguntaId);
    const existente = await ref.get();
    const audit = existente.exists ? auditUpdate(actorId) : auditCreate(actorId);
    await ref.set({ id: respuesta.preguntaId, ...respuesta, ...audit }, { merge: true });
  }

  async obtenerRespuestas(intentoId: string): Promise<Respuesta[]> {
    const snap = await db.collection(COL).doc(intentoId).collection("respuestas").get();
    return snap.docs.map((d) => ({
      preguntaId: d.get("preguntaId"),
      moduloId: d.get("moduloId"),
      alternativaId: d.get("alternativaId") ?? null,
    }));
  }

  async finalizar(
    id: string,
    resultado: ResultadoCalculado,
    motivo: "manual" | "tiempo",
    actorId: string,
  ): Promise<IntentoProps> {
    const ref = db.collection(COL).doc(id);
    await ref.set(
      {
        estado: "finalizado",
        fechaFin: new Date(),
        motivoFin: motivo,
        ...resultado,
        ...auditUpdate(actorId),
      },
      { merge: true },
    );
    const snap = await ref.get();
    return toDomain(id, snap.data() as FirebaseFirestore.DocumentData);
  }

  async listarVencidos(ahora: Date): Promise<IntentoProps[]> {
    const snap = await db
      .collection(COL)
      .where("estado", "==", "enProceso")
      .where("tiempoLimite", "<=", ahora)
      .get();
    return snap.docs.map((d) => toDomain(d.id, d.data()));
  }

  async listarFinalizadosPorExamen(examenId: string): Promise<IntentoProps[]> {
    // Tope de 1000 (top por puntaje): protege el límite de 1 MiB del doc del read model.
    const snap = await db
      .collection(COL)
      .where("examenId", "==", examenId)
      .where("estado", "==", "finalizado")
      .orderBy("puntaje", "desc")
      .limit(1000)
      .get();
    return snap.docs.map((d) => toDomain(d.id, d.data()));
  }

  async reabrir(id: string, nuevoTiempoLimite: Date, actorId: string): Promise<IntentoProps> {
    const ref = db.collection(COL).doc(id);
    await ref.set(
      {
        estado: "enProceso",
        tiempoLimite: nuevoTiempoLimite,
        fechaFin: null,
        motivoFin: null,
        puntaje: 0,
        correctas: 0,
        incorrectas: 0,
        noRespondidas: 0,
        ...auditUpdate(actorId),
      },
      { merge: true },
    );
    const snap = await ref.get();
    return toDomain(id, snap.data() as FirebaseFirestore.DocumentData);
  }
}
