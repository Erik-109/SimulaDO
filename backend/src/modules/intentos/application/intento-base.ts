import { DomainError } from "../../../shared/kernel/domain/errors";
import type { Actor } from "../../../shared/kernel/domain/types";
import type { ExamenRepository } from "../../examenes/public";
import { calcularResultado, type IntentoProps, type PuntajeConfig, type ResultadoCalculado, type Respuesta } from "../domain/intento";
import type { IntentoRepository } from "../domain/intento-repository";
import type { ExamenParaDocente } from "./tipos";

/** Base compartida por casos de uso del módulo intentos (repos + helpers comunes). */
export abstract class IntentoBase {
  constructor(
    protected readonly repo: IntentoRepository,
    protected readonly examenes: ExamenRepository,
  ) {}

  protected requireDocente(actor: Actor): void {
    if (actor.rol !== "docente" && actor.rol !== "admin") throw DomainError.forbidden();
  }

  protected requireAdmin(actor: Actor): void {
    if (actor.rol !== "admin") throw DomainError.forbidden();
  }

  protected async requerirPropietario(actor: Actor, intentoId: string): Promise<IntentoProps> {
    const intento = await this.repo.findById(intentoId);
    if (!intento) throw DomainError.notFound("Intento no encontrado");
    if (intento.usuarioId !== actor.usuarioId) throw DomainError.forbidden();
    return intento;
  }

  protected async examenParaDocente(examenId: string): Promise<ExamenParaDocente> {
    const examen = await this.examenes.findById(examenId);
    if (!examen) throw DomainError.notFound("Examen no encontrado");
    const props = examen.toPrimitives();
    const preguntas = await this.examenes.listarPreguntas(examenId);
    return {
      id: props.id,
      nombre: props.nombre,
      descripcion: props.descripcion,
      duracionMinutos: props.duracionMinutos,
      modulos: props.modulos.map((m) => ({ id: m.id, nombre: m.nombre, orden: m.orden })),
      preguntas: preguntas.map((p) => ({
        id: p.id,
        moduloId: p.moduloId,
        orden: p.orden,
        enunciado: p.enunciado,
        imagenes: p.imagenes,
        alternativas: p.alternativas.map((a) => ({ id: a.id, texto: a.texto })),
      })),
      urlExamen: props.urlExamen ?? null,
      urlSolucionario: props.urlSolucionario ?? null,
    };
  }

  protected async calcularYFinalizar(
    intento: IntentoProps,
    motivo: "manual" | "tiempo",
    actorId: string,
  ): Promise<IntentoProps> {
    const examen = await this.examenes.findById(intento.examenId);
    if (!examen) throw DomainError.notFound("Examen no encontrado");
    const [preguntas, respuestas] = await Promise.all([
      this.examenes.listarPreguntas(intento.examenId),
      this.repo.obtenerRespuestas(intento.id),
    ]);
    const props = examen.toPrimitives();
    const config: PuntajeConfig = {
      modalidadPuntaje: props.modalidadPuntaje,
      constanteExamen: props.constanteExamen,
      constantesPorModulo: Object.fromEntries(props.modulos.map((m) => [m.id, m.constante ?? 0])),
    };
    const respuestasMap = new Map<string, string | null>(respuestas.map((r: Respuesta) => [r.preguntaId, r.alternativaId]));
    const resultado: ResultadoCalculado = calcularResultado(preguntas, respuestasMap, config);
    return this.repo.finalizar(intento.id, resultado, motivo, actorId);
  }
}
