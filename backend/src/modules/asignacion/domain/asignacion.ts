export interface Asignacion {
  id: string;
  examenId: string;
  usuarioId: string;
  estado: "asignado" | "retirado";
}

export interface UltimoIntentoResumen {
  id: string;
  estado: string;
  puntaje: number;
  numeroIntento?: number;
  fechaInicio: string | null;
  tiempoLimite: string | null;
  fechaFin: string | null;
}

export interface AsignacionDocenteDetalle extends Asignacion {
  ultimoIntento?: UltimoIntentoResumen | null;
  titulo?: string;
  descripcion?: string;
  duracionMinutos?: number;
  numIntentos?: number;
}

/** Puerto de lectura de asignaciones (usado por otros módulos, p. ej. intentos). */
export interface AsignacionReader {
  findActiva(usuarioId: string, examenId: string): Promise<{ id: string } | null>;
  listarActivas(usuarioId: string): Promise<{ id: string; examenId: string }[]>;
}

export interface DetalleOmisionAsignacion {
  usuarioId: string;
  examenId: string;
  motivo: "ya_asignado" | "usuario_inactivo";
}

export interface ResultadoAsignarMasivo {
  creadas: number;
  omitidas: number;
  omitidasDetalle: DetalleOmisionAsignacion[];
}

export interface AsignacionRepository extends AsignacionReader {
  nextId(): Promise<string>;
  listarPorDocente(usuarioId: string): Promise<Asignacion[]>;
  contarActivasPorExamen(examenId: string): Promise<number>;
  asignar(usuarioId: string, examenId: string, actorId: string): Promise<Asignacion>;
  asignarMasivo(usuarioIds: string[], examenIds: string[], actorId: string): Promise<ResultadoAsignarMasivo>;
  retirar(usuarioId: string, examenId: string, actorId: string): Promise<void>;
}
