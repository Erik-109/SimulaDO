export type Rol = 'admin' | 'docente';
export type EstadoUsuario = 'activo' | 'inactivo';
export type Nivel = 'inicial' | 'primaria' | 'secundaria';
export type EstadoExamen = 'borrador' | 'terminado' | 'publicado';
export type ModalidadPuntaje = 'examen' | 'modulo';

export interface Usuario {
  id: string;
  nombres: string;
  apellidos: string | null;
  dni: string | null;
  celular: string | null;
  usuario: string;
  rol: Rol;
  nivel: Nivel | null;
  estado: EstadoUsuario;
}

export interface Perfil extends Usuario {}

export interface Modulo {
  id: string;
  nombre: string;
  orden: number;
  constante: number | null;
}

export interface Alternativa {
  id: string;
  texto: string;
  esCorrecta: boolean;
}

export interface Pregunta {
  id: string;
  moduloId: string;
  orden: number;
  enunciado: string;
  imagenes: string[];
  alternativas: Alternativa[];
}

export interface Examen {
  id: string;
  nombre: string;
  descripcion: string;
  fechaApertura: string;
  duracionMinutos: number;
  modalidadPuntaje: ModalidadPuntaje;
  constanteExamen: number | null;
  numIntentos: number;
  estado: EstadoExamen;
  modulos: Modulo[];
  urlExamen?: string | null;
  urlSolucionario?: string | null;
}

export interface ExamenDetalle extends Examen {
  preguntas: Pregunta[];
}

export interface AlternativaDocente {
  id: string;
  texto: string;
}

export interface PreguntaDocente {
  id: string;
  moduloId: string;
  orden: number;
  enunciado: string;
  imagenes: string[];
  alternativas: AlternativaDocente[];
}

export interface ExamenDocente {
  id: string;
  nombre: string;
  descripcion: string;
  duracionMinutos: number;
  modulos: { id: string; nombre: string; orden: number }[];
  preguntas: PreguntaDocente[];
  urlExamen?: string | null;
  urlSolucionario?: string | null;
}

export interface Intento {
  id: string;
  usuarioId: string;
  examenId: string;
  asignacionId: string;
  numeroIntento: number;
  estado: 'enProceso' | 'finalizado';
  fechaInicio: string;
  tiempoLimite: string;
  fechaFin: string | null;
  motivoFin: 'manual' | 'tiempo' | null;
  puntaje: number;
  correctas: number;
  incorrectas: number;
  noRespondidas: number;
}

export interface PanelDocente {
  pendientes: {
    examenId: string;
    asignacionId: string;
    nombre: string;
    duracionMinutos: number;
    fechaApertura: string;
  }[];
  enProceso: (Intento & { nombre: string })[];
  finalizados: (Intento & { nombre: string })[];
}

export interface RespuestaGuardada {
  preguntaId: string;
  moduloId: string;
  alternativaId: string | null;
}

export interface PreguntaRevision extends Pregunta {
  alternativaMarcadaId: string | null;
  alternativaCorrectaId: string | null;
}

export interface UltimoIntentoResumen {
  id: string;
  estado: 'enProceso' | 'finalizado';
  puntaje: number;
  numeroIntento: number;
  fechaInicio: string | null;
  tiempoLimite: string | null;
  fechaFin: string | null;
}

export interface Asignacion {
  id: string;
  examenId: string;
  estado: 'asignado' | 'retirado';
  ultimoIntento?: UltimoIntentoResumen | null;
  titulo?: string;
  descripcion?: string;
  duracionMinutos?: number;
  numIntentos?: number;
}
