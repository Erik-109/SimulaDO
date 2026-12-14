import type { Actor } from "../../../../shared/kernel/domain/types";
import type { ExamenRepository } from "../../../examenes/public";
import type { AsignacionReader } from "../../../asignacion/public";
import type { IntentoProps } from "../../domain/intento";
import type { IntentoRepository } from "../../domain/intento-repository";
import { IntentoBase } from "../intento-base";
import type { PanelDocente } from "../tipos";

/** Query: panel del docente (pendientes / en proceso / finalizados). */
export class PanelDocenteQuery extends IntentoBase {
  constructor(
    repo: IntentoRepository,
    examenes: ExamenRepository,
    private readonly asignaciones: AsignacionReader,
  ) {
    super(repo, examenes);
  }

  async ejecutar(actor: Actor, intentosPrecargados?: IntentoProps[]): Promise<PanelDocente> {
    this.requireDocente(actor);
    const [asignaciones, intentos] = await Promise.all([
      this.asignaciones.listarActivas(actor.usuarioId),
      intentosPrecargados ? Promise.resolve(intentosPrecargados) : this.repo.listarPorUsuario(actor.usuarioId),
    ]);

    const ultimoPorExamen = new Map<string, IntentoProps>();
    for (const it of intentos) {
      const prev = ultimoPorExamen.get(it.examenId);
      if (!prev || it.numeroIntento > prev.numeroIntento) ultimoPorExamen.set(it.examenId, it);
    }

    const nombres = new Map<string, string>();
    const nombreDe = async (examenId: string): Promise<string> => {
      if (!nombres.has(examenId)) {
        const ex = await this.examenes.findById(examenId);
        nombres.set(examenId, ex?.toPrimitives().nombre ?? "Examen");
      }
      return nombres.get(examenId)!;
    };

    const panel: PanelDocente = { pendientes: [], enProceso: [], finalizados: [] };
    for (const asg of asignaciones) {
      const ultimo = ultimoPorExamen.get(asg.examenId);
      if (!ultimo) {
        const examen = await this.examenes.findById(asg.examenId);
        if (examen && examen.esAsignable()) {
          const p = examen.toPrimitives();
          panel.pendientes.push({
            examenId: p.id,
            asignacionId: asg.id,
            nombre: p.nombre,
            duracionMinutos: p.duracionMinutos,
            fechaApertura: p.fechaApertura,
          });
        }
      } else if (ultimo.estado === "enProceso") {
        panel.enProceso.push({ ...ultimo, nombre: await nombreDe(ultimo.examenId) });
      } else {
        panel.finalizados.push({ ...ultimo, nombre: await nombreDe(ultimo.examenId) });
      }
    }
    return panel;
  }
}
