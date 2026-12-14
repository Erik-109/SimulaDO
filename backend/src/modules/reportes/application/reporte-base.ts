import { DomainError } from "../../../shared/kernel/domain/errors";
import type { Actor, FormatoExport } from "../../../shared/kernel/domain/types";
import type { UsuarioRepository } from "../../usuarios/public";
import type { ExamenRepository } from "../../examenes/public";
import type { IntentoReadPort } from "../../intentos/public";
import type { AsignacionRepository } from "../../asignacion/public";
import type { GeneradorExcel, GeneradorPdf } from "./ports";

export interface ReporteGenerado {
  filename: string;
  mimeType: string;
  buffer: Buffer;
}

export const MIME: Record<FormatoExport, string> = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export const EXT: Record<FormatoExport, string> = { pdf: "pdf", xlsx: "xlsx" };

/** Base de las consultas de reportes (solo lectura). */
export abstract class ReporteBase {
  constructor(
    protected readonly usuarios: UsuarioRepository,
    protected readonly examenes: ExamenRepository,
    protected readonly intentos: IntentoReadPort,
    protected readonly asignaciones: AsignacionRepository,
    protected readonly pdf: GeneradorPdf,
    protected readonly excel: GeneradorExcel,
  ) {}

  protected requireAdmin(actor: Actor): void {
    if (actor.rol !== "admin") throw DomainError.forbidden();
  }
}
