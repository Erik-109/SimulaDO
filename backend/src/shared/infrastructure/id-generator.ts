import { db, FieldValue } from "../../platform/firebase";

/**
 * Estrategia de IDs PREFIJO-AAAA-NNNN (NFR.02).
 * Usa una transacción sobre la colección `contadores` para garantizar orden y unicidad.
 */
export type EntityPrefix =
  | "USR"
  | "EXM"
  | "MOD"
  | "PRE"
  | "ALT"
  | "ASG"
  | "INT"
  | "RSP"
  | "BP_EXAM"
  | "BP_PRE"
  | "BP_ALT";

export async function nextId(
  prefix: EntityPrefix,
  year: number = new Date().getFullYear(),
): Promise<string> {
  const clave = `${prefix}-${year}`;
  const ref = db.collection("contadores").doc(clave);

  const valor = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const actual = (snap.exists ? (snap.get("valor") as number) : 0) + 1;
    tx.set(
      ref,
      { id: clave, valor: actual, fechaModificacion: FieldValue.serverTimestamp() },
      { merge: true },
    );
    return actual;
  });

  return `${clave}-${String(valor).padStart(4, "0")}`;
}

/**
 * Reserva un bloque de IDs de forma atómica en una SOLA transacción de red.
 * Ideal para guardados masivos (ej: 60 preguntas, 240 alternativas) en < 100ms.
 */
export async function nextIds(
  prefix: EntityPrefix,
  count: number,
  year: number = new Date().getFullYear(),
): Promise<string[]> {
  if (count <= 0) return [];
  const clave = `${prefix}-${year}`;
  const ref = db.collection("contadores").doc(clave);

  const inicio = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const actual = snap.exists ? (snap.get("valor") as number) : 0;
    const nuevo = actual + count;
    tx.set(
      ref,
      { id: clave, valor: nuevo, fechaModificacion: FieldValue.serverTimestamp() },
      { merge: true },
    );
    return actual;
  });

  const ids: string[] = [];
  for (let i = 1; i <= count; i++) {
    ids.push(`${clave}-${String(inicio + i).padStart(4, "0")}`);
  }
  return ids;
}
