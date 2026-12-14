import { DomainError } from "../../../../shared/kernel/domain/errors";
import type { Actor } from "../../../../shared/kernel/domain/types";
import { MIME, ReporteBase, type ReporteGenerado } from "../reporte-base";

/** Query: examen completo en PDF (con respuestas al final). */
export class ReporteExamenPdfQuery extends ReporteBase {
  async ejecutar(_actor: Actor, examenId: string, tipo?: string): Promise<ReporteGenerado> {
    const examen = await this.examenes.findById(examenId);
    if (!examen) throw DomainError.notFound("Examen no encontrado");
    const props = examen.toPrimitives();
    const preguntas = await this.examenes.listarPreguntas(examenId);
    
    // Por defecto es Solucionario (con respuestas resaltadas en amarillo)
    const esSolucionario = tipo !== "examen";

    // Extraer año de fechaApertura o año actual
    const fecha = props.fechaApertura ? new Date(props.fechaApertura) : new Date();
    const ano = isNaN(fecha.getFullYear()) ? new Date().getFullYear().toString() : fecha.getFullYear().toString();

    const buffer = await this.pdf.examen(
      props.nombre,
      props.modulos.map((m) => ({ id: m.id, nombre: m.nombre })),
      preguntas,
      {
        esSolucionario,
        subtitulo: "EDUCACIÓN BÁSICA REGULAR",
        especialidad: "PRIMARIA",
        ano,
        descripcion: props.descripcion,
      }
    );
    const suffix = esSolucionario ? "-SOLUCIONARIO" : "";
    const safeName = props.nombre.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
    return { filename: `${safeName}${suffix}.pdf`, mimeType: MIME.pdf, buffer };
  }
}
