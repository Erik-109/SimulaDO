import { DomainError } from "../../../../shared/kernel/domain/errors";
import type { Actor, FormatoExport } from "../../../../shared/kernel/domain/types";
import { EXT, MIME, ReporteBase, type ReporteGenerado } from "../reporte-base";

/** Query: ranking de docentes por examen en PDF/Excel. */
export class ReporteRankingQuery extends ReporteBase {
  async ejecutar(actor: Actor, examenId: string, formato: FormatoExport): Promise<ReporteGenerado> {
    this.requireAdmin(actor);
    const examen = await this.examenes.findById(examenId);
    if (!examen) throw DomainError.notFound("Examen no encontrado");
    const intentos = await this.intentos.rankingPorExamen(examenId);

    const filas: (string | number)[][] = [];
    let pos = 1;
    for (const it of intentos) {
      const u = await this.usuarios.findById(it.usuarioId);
      const p = u?.toPrimitives();
      filas.push([
        pos++,
        `${p?.nombres ?? ""} ${p?.apellidos ?? ""}`.trim() || it.usuarioId,
        it.puntaje,
        it.correctas,
        it.incorrectas,
        it.noRespondidas,
        it.fechaFin ? new Date(it.fechaFin).toLocaleString("es-PE") : "",
      ]);
    }

    const nombre = examen.toPrimitives().nombre;
    const filename = `ranking-${examenId}.${EXT[formato]}`;
    let buffer: Buffer;
    if (formato === "xlsx") {
      buffer = await this.excel.libro([
        { nombre: "Ranking", headers: ["Posición", "Docente", "Puntaje", "Correctas", "Incorrectas", "Sin responder", "Fecha"], filas },
      ]);
    } else {
      buffer = await this.pdf.tabla(
        `Ranking — ${nombre}`,
        [
          { header: "Pos", key: "pos", width: 40 },
          { header: "Docente", key: "docente", width: 220 },
          { header: "Puntaje", key: "puntaje", width: 70 },
          { header: "OK", key: "ok", width: 45 },
          { header: "Mal", key: "mal", width: 45 },
          { header: "Blanco", key: "blanco", width: 60 },
        ],
        filas.map((f) => ({ pos: f[0], docente: f[1], puntaje: f[2], ok: f[3], mal: f[4], blanco: f[5] })),
      );
    }
    return { filename, mimeType: MIME[formato], buffer };
  }
}
