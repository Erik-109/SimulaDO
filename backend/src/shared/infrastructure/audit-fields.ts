import { FieldValue } from "../../platform/firebase";
import type { AuditFields } from "../kernel/domain/types";

/** Campos de auditoría al crear un documento (NFR.01). */
export function auditCreate(actorId: string): Omit<AuditFields, "fechaCreacion" | "fechaModificacion"> & {
  fechaCreacion: unknown;
  fechaModificacion: unknown;
} {
  return {
    usuarioCreacionId: actorId,
    usuarioModificacionId: actorId,
    fechaCreacion: FieldValue.serverTimestamp(),
    fechaModificacion: FieldValue.serverTimestamp(),
    eliminado: false,
    usuarioEliminacionId: null,
    fechaEliminacion: null,
  };
}

/** Campos de auditoría al modificar un documento. */
export function auditUpdate(actorId: string) {
  return {
    usuarioModificacionId: actorId,
    fechaModificacion: FieldValue.serverTimestamp(),
  };
}

/** Campos de auditoría al eliminar lógicamente (reversible). */
export function auditSoftDelete(actorId: string) {
  return {
    eliminado: true,
    usuarioEliminacionId: actorId,
    fechaEliminacion: FieldValue.serverTimestamp(),
    ...auditUpdate(actorId),
  };
}

/** Campos de auditoría al restaurar un documento eliminado lógicamente. */
export function auditRestore(actorId: string) {
  return {
    eliminado: false,
    usuarioEliminacionId: null,
    fechaEliminacion: null,
    ...auditUpdate(actorId),
  };
}
