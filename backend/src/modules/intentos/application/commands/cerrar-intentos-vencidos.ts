import { logger } from "../../../../platform/logger";
import type { ExamenRepository } from "../../../examenes/public";
import type { IntentoProps } from "../../domain/intento";
import type { IntentoRepository } from "../../domain/intento-repository";
import { IntentoBase } from "../intento-base";

/**
 * Command: cierre perezoso de intentos vencidos (FR.01.4.1 / NFR.05).
 * Cierra intentos cuyo tiempoLimite expiró y siguen "enProceso" (docente que
 * cerró el navegador o perdió conexión). Se invoca desde las superficies de
 * lectura (panel docente, ranking, asignaciones) y como red de seguridad por
 * el scheduler diario. Reutiliza el mismo cálculo de puntaje del flujo normal.
 */
export class CerrarIntentosVencidos extends IntentoBase {
  constructor(repo: IntentoRepository, examenes: ExamenRepository) {
    super(repo, examenes);
  }

  /**
   * Cierra los intentos vencidos de un docente y devuelve la lista completa
   * con los cerrados ya actualizados (permite al panel reutilizarla sin repetir la consulta).
   */
  async delUsuario(usuarioId: string): Promise<{ cerrados: number; intentos: IntentoProps[] }> {
    const intentos = await this.repo.listarPorUsuario(usuarioId);
    const { cerrados, actualizados } = await this.cerrar(intentos);
    return { cerrados, intentos: actualizados };
  }

  /** Cierra los intentos vencidos de un examen (reutiliza el índice estado+tiempoLimite). */
  async delExamen(examenId: string): Promise<number> {
    const vencidos = await this.repo.listarVencidos(new Date());
    const { cerrados } = await this.cerrar(vencidos.filter((i) => i.examenId === examenId));
    return cerrados;
  }

  private async cerrar(
    intentos: IntentoProps[],
  ): Promise<{ cerrados: number; actualizados: IntentoProps[] }> {
    const ahora = Date.now();
    const pendientes = intentos.filter(
      (i) => i.estado === "enProceso" && i.tiempoLimite.getTime() <= ahora,
    );
    if (pendientes.length === 0) return { cerrados: 0, actualizados: intentos };
    const resultados = await Promise.allSettled(
      pendientes.map((i) => this.calcularYFinalizar(i, "tiempo", i.usuarioId)),
    );
    const cerradosMap = new Map<string, IntentoProps>();
    let cerrados = 0;
    resultados.forEach((r, idx) => {
      if (r.status === "fulfilled") {
        cerrados += 1;
        cerradosMap.set(pendientes[idx].id, r.value);
      } else {
        logger.error("cerrarIntentosVencidos", { error: String(r.reason) });
      }
    });
    return { cerrados, actualizados: intentos.map((i) => cerradosMap.get(i.id) ?? i) };
  }
}
