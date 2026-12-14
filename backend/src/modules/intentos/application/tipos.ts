import type { IntentoProps } from "../domain/intento";

export interface ExamenParaDocente {
  id: string;
  nombre: string;
  descripcion: string;
  duracionMinutos: number;
  modulos: { id: string; nombre: string; orden: number }[];
  preguntas: {
    id: string;
    moduloId: string;
    orden: number;
    enunciado: string;
    imagenes: string[];
    alternativas: { id: string; texto: string }[];
  }[];
  urlExamen?: string | null;
  urlSolucionario?: string | null;
}

export interface PanelDocente {
  pendientes: { examenId: string; asignacionId: string; nombre: string; duracionMinutos: number; fechaApertura: Date }[];
  enProceso: (IntentoProps & { nombre: string })[];
  finalizados: (IntentoProps & { nombre: string })[];
}
