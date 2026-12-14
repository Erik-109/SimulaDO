import type { Actor, FormatoExport } from "../../../../shared/kernel/domain/types";
import type { HojaExcel } from "../ports";
import { EXT, MIME, ReporteBase, type ReporteGenerado } from "../reporte-base";

/** Query: reporte de docentes (total y por examen) en PDF/Excel. */
export class ReporteDocentesQuery extends ReporteBase {
  async ejecutar(actor: Actor, formato: FormatoExport, examenId?: string): Promise<ReporteGenerado> {
    this.requireAdmin(actor);
    const docentes = (await this.usuarios.listar({ rol: "docente", pageSize: 1000 })).items;
    const examenes = (await this.examenes.listar({ pageSize: 1000 })).items;

    const filasDocentes = docentes.map((u) => {
      const p = u.toPrimitives();
      return [p.id, p.nombres, p.apellidos ?? "", p.celular ?? "", p.nivel ?? "", p.estado] as (string | number)[];
    });

    const filasPorExamen: (string | number)[][] = [];
    for (const ex of examenes) {
      if (examenId && ex.id !== examenId) continue;
      const p = ex.toPrimitives();
      const count = await this.asignaciones.contarActivasPorExamen(ex.id);
      filasPorExamen.push([p.id, p.nombre, p.estado, count]);
    }

    const filename = `reporte-docentes.${EXT[formato]}`;
    let buffer: Buffer;
    if (formato === "xlsx") {
      const hojas: HojaExcel[] = [
        { nombre: "Docentes", headers: ["ID", "Nombres", "Apellidos", "Celular", "Nivel", "Estado"], filas: filasDocentes },
        { nombre: "Por examen", headers: ["ID", "Examen", "Estado", "Docentes"], filas: filasPorExamen },
      ];
      buffer = await this.excel.libro(hojas);
    } else {
      buffer = await this.pdf.tabla(
        `Reporte de docentes (total: ${docentes.length})`,
        [
          { header: "ID", key: "id", width: 80 },
          { header: "Nombres", key: "nombres", width: 110 },
          { header: "Apellidos", key: "apellidos", width: 110 },
          { header: "Celular", key: "celular", width: 70 },
          { header: "Nivel", key: "nivel", width: 70 },
          { header: "Estado", key: "estado", width: 60 },
        ],
        filasDocentes.map((f) => ({ id: f[0], nombres: f[1], apellidos: f[2], celular: f[3], nivel: f[4], estado: f[5] })),
      );
    }
    return { filename, mimeType: MIME[formato], buffer };
  }
}
