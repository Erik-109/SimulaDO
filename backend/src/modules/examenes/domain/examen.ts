import { DomainError } from "../../../shared/kernel/domain/errors";
import type { EstadoExamen, ModalidadPuntaje } from "../../../shared/kernel/domain/types";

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

export interface ExamenProps {
  id: string;
  nombre: string;
  descripcion: string;
  fechaApertura: Date;
  duracionMinutos: number;
  modalidadPuntaje: ModalidadPuntaje;
  constanteExamen: number | null;
  numIntentos: number;
  estado: EstadoExamen;
  modulos: Modulo[];
  urlExamen?: string | null;
  urlSolucionario?: string | null;
}

/** Agregado Examen y reglas de su estructura/ciclo de vida. */
export class Examen {
  private constructor(private readonly props: ExamenProps) {}

  static create(props: ExamenProps): Examen {
    Examen.validar(props);
    return new Examen(props);
  }

  private static validar(p: ExamenProps): void {
    if (!p.nombre || p.nombre.trim().length === 0) {
      throw DomainError.validation("El nombre del examen es obligatorio");
    }
    if (p.duracionMinutos <= 0) {
      throw DomainError.validation("La duración debe ser mayor a 0 minutos");
    }
    if (p.numIntentos < 1) {
      throw DomainError.validation("El número de intentos debe ser al menos 1");
    }
    if (p.modalidadPuntaje === "examen" && (p.constanteExamen ?? 0) <= 0) {
      throw DomainError.validation("La constante del examen debe ser mayor a 0");
    }
  }

  /** Invariante de contenido: exactamente una alternativa correcta por pregunta. */
  static validarPregunta(pregunta: Pregunta): void {
    if (!pregunta.enunciado || pregunta.enunciado.trim().length === 0) {
      throw DomainError.validation("El enunciado es obligatorio");
    }
    const correctas = pregunta.alternativas.filter((a) => a.esCorrecta).length;
    if (correctas !== 1) {
      throw DomainError.validation("Cada pregunta debe tener exactamente una alternativa correcta");
    }
  }

  static puedePublicarse(examen: Examen): boolean {
    return examen.props.modulos.length > 0;
  }

  get id() { return this.props.id; }
  get estado() { return this.props.estado; }
  get modulos() { return [...this.props.modulos]; }

  esAsignable(): boolean {
    return this.props.estado === "publicado";
  }

  toPrimitives(): ExamenProps {
    return {
      ...this.props,
      urlExamen: this.props.urlExamen ?? null,
      urlSolucionario: this.props.urlSolucionario ?? null,
      modulos: [...this.props.modulos],
    };
  }
}
