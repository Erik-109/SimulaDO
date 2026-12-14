import type { Pregunta } from "../../examenes/public";

export interface FilaTabla {
  [key: string]: string | number;
}

export interface ColumnaTabla {
  header: string;
  key: string;
  width: number;
}

export interface HojaExcel {
  nombre: string;
  headers: string[];
  filas: (string | number)[][];
}

/** Puerto de generación de PDF (implementado en infrastructure). */
export interface GeneradorPdf {
  tabla(titulo: string, columnas: ColumnaTabla[], filas: FilaTabla[]): Promise<Buffer>;
  examen(
    titulo: string,
    modulos: { id: string; nombre: string }[],
    preguntas: Pregunta[],
    opciones?: { esSolucionario?: boolean; subtitulo?: string; especialidad?: string; ano?: string; descripcion?: string }
  ): Promise<Buffer>;
}

/** Puerto de generación de Excel (implementado en infrastructure). */
export interface GeneradorExcel {
  libro(hojas: HojaExcel[]): Promise<Buffer>;
}
