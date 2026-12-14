import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { contenedor } from "../../../platform/di";
import { logger } from "../../../platform/logger";
import { debeProyectarRanking } from "../application/commands/proyectar-ranking";

/**
 * Proyección: al cambiar un intento, reproyecta el read model de ranking de su examen.
 * Mantiene `intentosRanking/{examenId}` consistente (eventualmente).
 * Se ignora deliberadamente cualquier escritura que no involucra un finalizado
 * (p. ej. la creación de un intento en proceso): no agrega ni quita filas.
 */
export const rankingProjection = onDocumentWritten(
  {
    document: "intentos/{intentoId}",
    region: "us-central1",
    minInstances: 0,
    memory: "256MiB",
    timeoutSeconds: 30,
  },
  async (event) => {
    const after = event.data?.after?.data();
    const before = event.data?.before?.data();
    const examenId = (after ?? before)?.examenId as string | undefined;
    if (!examenId) return;
    if (!debeProyectarRanking(before as { estado?: string } | undefined, after as { estado?: string } | undefined)) return;
    try {
      await contenedor.proyectarRanking.ejecutar(examenId);
    } catch (e) {
      logger.error("rankingProjection", {
        examenId,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  },
);
