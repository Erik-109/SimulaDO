/**
 * Errores de dominio. Independientes del transporte (HTTP/Functions).
 * La capa `interfaces` los traduce a HttpsError.
 */
export type DomainErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "ALREADY_EXISTS"
  | "PRECONDITION"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "INTERNAL";

export class DomainError extends Error {
  constructor(
    public readonly code: DomainErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "DomainError";
  }

  static validation(message: string, details?: Record<string, unknown>) {
    return new DomainError("VALIDATION", message, details);
  }
  static notFound(message: string) {
    return new DomainError("NOT_FOUND", message);
  }
  static alreadyExists(message: string) {
    return new DomainError("ALREADY_EXISTS", message);
  }
  static precondition(message: string) {
    return new DomainError("PRECONDITION", message);
  }
  static unauthorized(message = "No autenticado") {
    return new DomainError("UNAUTHORIZED", message);
  }
  static forbidden(message = "No autorizado") {
    return new DomainError("FORBIDDEN", message);
  }
}
