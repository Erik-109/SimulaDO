import type { Actor } from "../../../../shared/kernel/domain/types";
import type { ExamenRepository } from "../../../examenes/public";
import type { IntentoProps } from "../../domain/intento";
import type { IntentoRepository } from "../../domain/intento-repository";
import { IntentoBase } from "../intento-base";

/** Command: finaliza un intento (manual o por tiempo) y calcula el puntaje. */
export class FinalizarIntento extends IntentoBase {
  constructor(repo: IntentoRepository, examenes: ExamenRepository) {
    super(repo, examenes);
  }

  async ejecutar(actor: Actor, intentoId: string, motivo: "manual" | "tiempo" = "manual"): Promise<IntentoProps> {
    const intento = await this.requerirPropietario(actor, intentoId);
    if (intento.estado === "finalizado") return intento;
    return this.calcularYFinalizar(intento, motivo, actor.usuarioId);
  }

  /** Usado por la Function programada para cerrar intentos vencidos (FR.01.4.1). */
  async vencidos(): Promise<{ finalizados: number }> {
    const vencidos = await this.repo.listarVencidos(new Date());
    for (const intento of vencidos) {
      await this.calcularYFinalizar(intento, "tiempo", intento.usuarioId);
    }
    return { finalizados: vencidos.length };
  }
}
