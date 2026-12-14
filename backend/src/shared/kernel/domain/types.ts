/** Tipos y contratos compartidos del dominio. */

export type Rol = "admin" | "docente";
export type EstadoUsuario = "activo" | "inactivo";
export type Nivel = "inicial" | "primaria" | "secundaria";
export type EstadoExamen = "borrador" | "terminado" | "publicado";
export type ModalidadPuntaje = "examen" | "modulo";
export type EstadoIntento = "enProceso" | "finalizado";
export type MotivoFin = "manual" | "tiempo";
export type FormatoExport = "pdf" | "xlsx";

/** Campos de auditoría presentes en todo documento persistido (NFR.01). */
export interface AuditFields {
  usuarioCreacionId: string;
  usuarioModificacionId: string;
  fechaCreacion: FirebaseFirestore.Timestamp | unknown;
  fechaModificacion: FirebaseFirestore.Timestamp | unknown;
  eliminado: boolean;
  usuarioEliminacionId: string | null;
  fechaEliminacion: FirebaseFirestore.Timestamp | null;
}

/** Actor autenticado que ejecuta un caso de uso. */
export interface Actor {
  uid: string;
  usuarioId: string;
  rol: Rol;
}
