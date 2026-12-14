import { db, FieldValue } from "../../../../platform/firebase";
import type { RankingFila } from "../../application/read/intento-read-port";
import type { RankingReadModelPort } from "../../application/read/ranking-read-model-port";

const COL = "intentosRanking";

/** Read model materializado del ranking por examen. */
export class RankingFirestoreReadModel implements RankingReadModelPort {
  async guardarRanking(examenId: string, filas: RankingFila[]): Promise<void> {
    await db
      .collection(COL)
      .doc(examenId)
      .set({ examenId, filas, actualizadoEn: FieldValue.serverTimestamp() }, { merge: true });
  }

  async leerRanking(examenId: string): Promise<RankingFila[] | null> {
    const snap = await db.collection(COL).doc(examenId).get();
    if (!snap.exists) return null;
    return (snap.get("filas") as RankingFila[] | undefined) ?? [];
  }
}
