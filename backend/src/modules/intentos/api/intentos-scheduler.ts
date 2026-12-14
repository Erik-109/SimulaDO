import { onSchedule } from "firebase-functions/v2/scheduler";
import { contenedor } from "../../../platform/di";
import { logger } from "../../../platform/logger";

/**
 * Cierre automático por tiempo (FR.01.4.1) — red de seguridad diaria.
 * El cierre inmediato ocurre bajo demanda en las superficies de lectura
 * (panel docente, ranking, asignaciones) vía CerrarIntentosVencidos; este job
 * garantiza que ningún intento vencido quede abierto aunque nadie lo lea.
 */
export const intentosAutoFinalizar = onSchedule(
  {
    schedule: "0 3 * * *",
    timeZone: "America/Lima",
    region: "us-central1",
    minInstances: 0,
    memory: "256MiB",
    timeoutSeconds: 60,
  },
  async () => {
    const { finalizados } = await contenedor.finalizarIntento.vencidos();
    logger.info("intentosAutoFinalizar", { finalizados });
  },
);
