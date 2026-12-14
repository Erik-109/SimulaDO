/** Resultado explícito para casos de uso (sin depender de excepciones para el flujo esperado). */
export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const fail = <E>(error: E): Result<never, E> => ({ ok: false, error });

/** Contrato base de un caso de uso. */
export interface UseCase<Input, Output> {
  execute(input: Input): Promise<Output>;
}

/** Paginación estándar basada en cursor y offset. */
export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
  total?: number;
  page?: number;
  pageSize?: number;
  totalPages?: number;
  stats?: {
    todos: number;
    admins: number;
    docentes: number;
    inactivos: number;
  };
}

export interface PageQuery {
  pageSize: number;
  cursor?: string | null;
  page?: number;
}
