import { DomainError } from "../../../shared/kernel/domain/errors";
import type { Actor, EstadoExamen } from "../../../shared/kernel/domain/types";
import type { Paginated } from "../../../shared/kernel/application/result";
import { Examen, type Alternativa, type Modulo, type Pregunta } from "../domain/examen";
import type {
  ExamenCreateData,
  ExamenFiltro,
  ExamenRepository,
  ExamenUpdateData,
} from "../domain/examen-repository";

/** Casos de uso del contexto examenes. */
export class ExamenService {
  constructor(private readonly repo: ExamenRepository) {}

  async crear(actor: Actor, data: ExamenCreateData): Promise<Examen> {
    this.requireAdmin(actor);
    const id = await this.repo.nextId();
    Examen.create({ ...data, id, estado: "borrador", modulos: [] });
    return this.repo.crear(id, data, actor.usuarioId);
  }

  async listar(actor: Actor, filtro: ExamenFiltro): Promise<Paginated<Examen>> {
    this.requireAdmin(actor);
    return this.repo.listar(filtro);
  }

  async obtener(actor: Actor, id: string): Promise<Examen> {
    this.requireAdmin(actor);
    const examen = await this.repo.findById(id);
    if (!examen) throw DomainError.notFound("Examen no encontrado");
    return examen;
  }

  async actualizar(actor: Actor, id: string, data: ExamenUpdateData): Promise<Examen> {
    this.requireAdmin(actor);
    const examen = await this.repo.findById(id);
    if (!examen) throw DomainError.notFound("Examen no encontrado");
    // La edición de un examen publicado solo afecta a intentos futuros (no reconstruye intentos en curso).
    return this.repo.actualizar(id, data, actor.usuarioId);
  }

  async cambiarEstado(actor: Actor, id: string, estado: EstadoExamen): Promise<Examen> {
    this.requireAdmin(actor);
    const examen = await this.repo.findById(id);
    if (!examen) throw DomainError.notFound("Examen no encontrado");
    if (estado === "publicado") {
      const preguntas = await this.repo.listarPreguntas(id);
      if (examen.modulos.length === 0 || preguntas.length === 0) {
        throw DomainError.precondition("El examen debe tener módulos y preguntas para publicarse");
      }
    }
    return this.repo.cambiarEstado(id, estado, actor.usuarioId);
  }

  async duplicar(actor: Actor, id: string, nombre?: string): Promise<Examen> {
    this.requireAdmin(actor);
    const original = await this.repo.findById(id);
    if (!original) throw DomainError.notFound("Examen no encontrado");
    const nuevoId = await this.repo.nextId();
    return this.repo.duplicar(id, nuevoId, actor.usuarioId, nombre);
  }

  async eliminar(actor: Actor, id: string): Promise<void> {
    this.requireAdmin(actor);
    await this.repo.eliminar(id, actor.usuarioId);
  }

  async restaurar(actor: Actor, id: string): Promise<Examen> {
    this.requireAdmin(actor);
    return this.repo.restaurar(id, actor.usuarioId);
  }

  async listarPreguntas(actor: Actor, examenId: string): Promise<Pregunta[]> {
    this.requireAdmin(actor);
    return this.repo.listarPreguntas(examenId);
  }

  async guardarModulos(actor: Actor, examenId: string, modulos: Modulo[]): Promise<Examen> {
    this.requireAdmin(actor);
    const conIds: Modulo[] = [];
    let orden = 0;
    for (const m of modulos) {
      const id = m.id && m.id.length > 0 ? m.id : await this.repo.nextModuloId();
      if (!m.nombre || m.nombre.trim().length === 0) {
        throw DomainError.validation("El módulo debe tener un nombre");
      }
      conIds.push({ id, nombre: m.nombre, orden: orden++, constante: m.constante ?? null });
    }
    return this.repo.guardarModulos(examenId, conIds, actor.usuarioId);
  }

  async guardarPregunta(actor: Actor, examenId: string, pregunta: Pregunta): Promise<void> {
    this.requireAdmin(actor);
    const id = pregunta.id && pregunta.id.length > 0 ? pregunta.id : await this.repo.nextPreguntaId();
    const alternativas: Alternativa[] = [];
    for (const a of pregunta.alternativas) {
      const aid = a.id && a.id.length > 0 ? a.id : await this.repo.nextAlternativaId();
      alternativas.push({ id: aid, texto: a.texto, esCorrecta: a.esCorrecta });
    }
    const normalizada: Pregunta = { ...pregunta, id, alternativas };
    Examen.validarPregunta(normalizada);
    await this.repo.guardarPregunta(examenId, normalizada, actor.usuarioId);
  }

  async eliminarPregunta(actor: Actor, examenId: string, preguntaId: string): Promise<void> {
    this.requireAdmin(actor);
    await this.repo.eliminarPregunta(examenId, preguntaId, actor.usuarioId);
  }

  private requireAdmin(actor: Actor): void {
    if (actor.rol !== "admin") throw DomainError.forbidden();
  }
}
