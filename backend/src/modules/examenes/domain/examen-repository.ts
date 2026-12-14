import type { PageQuery, Paginated } from "../../../shared/kernel/application/result";
import type { EstadoExamen, ModalidadPuntaje } from "../../../shared/kernel/domain/types";
import type { Examen, Modulo, Pregunta } from "./examen";

export interface ExamenCreateData {
  nombre: string;
  descripcion: string;
  fechaApertura: Date;
  duracionMinutos: number;
  modalidadPuntaje: ModalidadPuntaje;
  constanteExamen: number | null;
  numIntentos: number;
  urlExamen?: string | null;
  urlSolucionario?: string | null;
}

export interface ExamenUpdateData extends Partial<ExamenCreateData> {
  estado?: EstadoExamen;
}

export interface ExamenFiltro extends PageQuery {
  estado?: EstadoExamen;
  texto?: string;
  incluirEliminados?: boolean;
}

export interface ExamenRepository {
  nextId(): Promise<string>;
  nextModuloId(): Promise<string>;
  nextPreguntaId(): Promise<string>;
  nextAlternativaId(): Promise<string>;
  findById(id: string): Promise<Examen | null>;
  listar(filtro: ExamenFiltro): Promise<Paginated<Examen>>;
  crear(id: string, data: ExamenCreateData, actorId: string): Promise<Examen>;
  actualizar(id: string, data: ExamenUpdateData, actorId: string): Promise<Examen>;
  cambiarEstado(id: string, estado: EstadoExamen, actorId: string): Promise<Examen>;
  duplicar(id: string, nuevoId: string, actorId: string, nombre?: string): Promise<Examen>;
  eliminar(id: string, actorId: string): Promise<void>;
  restaurar(id: string, actorId: string): Promise<Examen>;

  guardarModulos(id: string, modulos: Modulo[], actorId: string): Promise<Examen>;
  listarPreguntas(examenId: string): Promise<Pregunta[]>;
  obtenerPregunta(examenId: string, preguntaId: string): Promise<Pregunta | null>;
  guardarPregunta(examenId: string, pregunta: Pregunta, actorId: string): Promise<void>;
  eliminarPregunta(examenId: string, preguntaId: string, actorId: string): Promise<void>;
}
