import { db, FieldValue } from "../../../platform/firebase";
import { DomainError } from "../../../shared/kernel/domain/errors";
import { auditCreate, auditRestore, auditSoftDelete, auditUpdate } from "../../../shared/infrastructure/audit-fields";
import { nextId } from "../../../shared/infrastructure/id-generator";
import type { Paginated } from "../../../shared/kernel/application/result";
import { Examen, type Modulo, type Pregunta } from "../domain/examen";
import type {
  ExamenCreateData,
  ExamenFiltro,
  ExamenRepository,
  ExamenUpdateData,
} from "../domain/examen-repository";

const COL = "examenes";

function toDomain(id: string, d: FirebaseFirestore.DocumentData): Examen {
  return Examen.create({
    id,
    nombre: d.nombre,
    descripcion: d.descripcion ?? "",
    fechaApertura: d.fechaApertura?.toDate?.() ?? new Date(d.fechaApertura),
    duracionMinutos: d.duracionMinutos,
    modalidadPuntaje: d.modalidadPuntaje,
    constanteExamen: d.constanteExamen ?? null,
    numIntentos: d.numIntentos,
    estado: d.estado,
    modulos: d.modulos ?? [],
    urlExamen: d.urlExamen ?? null,
    urlSolucionario: d.urlSolucionario ?? null,
  });
}

function toPregunta(id: string, d: FirebaseFirestore.DocumentData): Pregunta {
  return {
    id,
    moduloId: d.moduloId,
    orden: d.orden ?? 0,
    enunciado: d.enunciado ?? "",
    imagenes: d.imagenes ?? [],
    alternativas: d.alternativas ?? [],
  };
}

export class ExamenFirestoreRepository implements ExamenRepository {
  nextId(): Promise<string> {
    return nextId("EXM");
  }

  nextModuloId(): Promise<string> {
    return nextId("MOD");
  }

  nextPreguntaId(): Promise<string> {
    return nextId("PRE");
  }

  nextAlternativaId(): Promise<string> {
    return nextId("ALT");
  }

  async findById(id: string): Promise<Examen | null> {
    const snap = await db.collection(COL).doc(id).get();
    if (!snap.exists || snap.get("eliminado") === true) return null;
    return toDomain(snap.id, snap.data() as FirebaseFirestore.DocumentData);
  }

  async listar(filtro: ExamenFiltro): Promise<Paginated<Examen>> {
    let query: FirebaseFirestore.Query = db.collection(COL);
    if (!filtro.incluirEliminados) query = query.where("eliminado", "==", false);
    if (filtro.estado) query = query.where("estado", "==", filtro.estado);
    query = query.orderBy("fechaCreacion", "desc").limit(filtro.pageSize);
    if (filtro.cursor) {
      const cursorDoc = await db.collection(COL).doc(filtro.cursor).get();
      if (cursorDoc.exists) query = query.startAfter(cursorDoc);
    }
    const snap = await query.get();
    const items = snap.docs.map((d) => toDomain(d.id, d.data()));
    const last = snap.docs[snap.docs.length - 1];
    return { items, nextCursor: snap.size === filtro.pageSize && last ? last.id : null };
  }

  async crear(id: string, data: ExamenCreateData, actorId: string): Promise<Examen> {
    const doc = {
      id,
      ...data,
      urlExamen: data.urlExamen ?? null,
      urlSolucionario: data.urlSolucionario ?? null,
      estado: "borrador" as const,
      modulos: [] as Modulo[],
      ...auditCreate(actorId),
    };
    await db.collection(COL).doc(id).set(doc);
    return toDomain(id, doc);
  }

  async actualizar(id: string, data: ExamenUpdateData, actorId: string): Promise<Examen> {
    const ref = db.collection(COL).doc(id);
    const docData: Record<string, unknown> = { ...data, ...auditUpdate(actorId) };
    if ("urlExamen" in data) docData.urlExamen = data.urlExamen ?? null;
    if ("urlSolucionario" in data) docData.urlSolucionario = data.urlSolucionario ?? null;
    await ref.set(docData, { merge: true });
    const snap = await ref.get();
    if (!snap.exists) throw DomainError.notFound("Examen no encontrado");
    return toDomain(id, snap.data() as FirebaseFirestore.DocumentData);
  }

  async cambiarEstado(id: string, estado: string, actorId: string): Promise<Examen> {
    return this.actualizar(id, { estado: estado as never }, actorId);
  }

  async duplicar(id: string, nuevoId: string, actorId: string, nombre?: string): Promise<Examen> {
    const original = await db.collection(COL).doc(id).get();
    if (!original.exists) throw DomainError.notFound("Examen no encontrado");
    const o = original.data() as FirebaseFirestore.DocumentData;

    const modulos: Modulo[] = await Promise.all(
      ((o.modulos ?? []) as Modulo[]).map(async (m) => ({ ...m, id: await nextId("MOD") })),
    );
    const idMap = new Map<string, string>();
    ((o.modulos ?? []) as Modulo[]).forEach((m, i) => idMap.set(m.id, modulos[i].id));

    const nuevo = {
      id: nuevoId,
      nombre: nombre ?? `${o.nombre} (copia)`,
      descripcion: o.descripcion ?? "",
      fechaApertura: o.fechaApertura,
      duracionMinutos: o.duracionMinutos,
      modalidadPuntaje: o.modalidadPuntaje,
      constanteExamen: o.constanteExamen ?? null,
      numIntentos: o.numIntentos,
      urlExamen: o.urlExamen ?? null,
      urlSolucionario: o.urlSolucionario ?? null,
      estado: "borrador" as const,
      modulos,
      ...auditCreate(actorId),
    };
    await db.collection(COL).doc(nuevoId).set(nuevo);

    const preguntasSnap = await db.collection(COL).doc(id).collection("preguntas").get();
    const batch = db.batch();
    for (const p of preguntasSnap.docs) {
      const pd = p.data();
      const nuevaPreguntaId = await nextId("PRE");
      const alternativas = await Promise.all(
        ((pd.alternativas ?? []) as Pregunta["alternativas"]).map(async (a) => ({
          ...a,
          id: await nextId("ALT"),
        })),
      );
      batch.set(db.collection(COL).doc(nuevoId).collection("preguntas").doc(nuevaPreguntaId), {
        id: nuevaPreguntaId,
        moduloId: idMap.get(pd.moduloId) ?? pd.moduloId,
        orden: pd.orden ?? 0,
        enunciado: pd.enunciado ?? "",
        imagenes: pd.imagenes ?? [],
        alternativas,
        ...auditCreate(actorId),
      });
    }
    await batch.commit();
    return toDomain(nuevoId, nuevo);
  }

  async eliminar(id: string, actorId: string): Promise<void> {
    await db.collection(COL).doc(id).set(auditSoftDelete(actorId), { merge: true });
  }

  async restaurar(id: string, actorId: string): Promise<Examen> {
    const ref = db.collection(COL).doc(id);
    await ref.set(auditRestore(actorId), { merge: true });
    const snap = await ref.get();
    return toDomain(id, snap.data() as FirebaseFirestore.DocumentData);
  }

  async guardarModulos(id: string, modulos: Modulo[], actorId: string): Promise<Examen> {
    const ref = db.collection(COL).doc(id);
    await ref.set({ modulos, ...auditUpdate(actorId) }, { merge: true });
    const snap = await ref.get();
    if (!snap.exists) throw DomainError.notFound("Examen no encontrado");
    return toDomain(id, snap.data() as FirebaseFirestore.DocumentData);
  }

  async listarPreguntas(examenId: string): Promise<Pregunta[]> {
    const snap = await db
      .collection(COL)
      .doc(examenId)
      .collection("preguntas")
      .where("eliminado", "==", false)
      .orderBy("orden", "asc")
      .get();
    return snap.docs.map((d) => toPregunta(d.id, d.data()));
  }

  async obtenerPregunta(examenId: string, preguntaId: string): Promise<Pregunta | null> {
    const snap = await db.collection(COL).doc(examenId).collection("preguntas").doc(preguntaId).get();
    if (!snap.exists) return null;
    const data = snap.data() as FirebaseFirestore.DocumentData;
    if (data.eliminado !== false) return null;
    return toPregunta(snap.id, data);
  }

  async guardarPregunta(examenId: string, pregunta: Pregunta, actorId: string): Promise<void> {
    const ref = db.collection(COL).doc(examenId).collection("preguntas").doc(pregunta.id);
    const existente = await ref.get();
    const audit = existente.exists ? auditUpdate(actorId) : auditCreate(actorId);
    await ref.set({ ...pregunta, ...audit }, { merge: true });
  }

  async eliminarPregunta(examenId: string, preguntaId: string, actorId: string): Promise<void> {
    await db
      .collection(COL)
      .doc(examenId)
      .collection("preguntas")
      .doc(preguntaId)
      .set({ ...auditSoftDelete(actorId), fechaModificacion: FieldValue.serverTimestamp() }, { merge: true });
  }
}
