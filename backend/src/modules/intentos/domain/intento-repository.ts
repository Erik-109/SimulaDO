import type { IntentoProps, Respuesta, ResultadoCalculado } from "./intento";

export interface IntentoRepository {
  nextId(): Promise<string>;
  findById(id: string): Promise<IntentoProps | null>;
  findEnProceso(usuarioId: string, examenId: string): Promise<IntentoProps | null>;
  listarPorUsuario(usuarioId: string): Promise<IntentoProps[]>;
  contarIntentos(usuarioId: string, examenId: string): Promise<number>;
  crear(props: IntentoProps, actorId: string): Promise<IntentoProps>;
  guardarRespuesta(intentoId: string, respuesta: Respuesta, actorId: string): Promise<void>;
  obtenerRespuestas(intentoId: string): Promise<Respuesta[]>;
  finalizar(id: string, resultado: ResultadoCalculado, motivo: "manual" | "tiempo", actorId: string): Promise<IntentoProps>;
  listarVencidos(ahora: Date): Promise<IntentoProps[]>;
  listarFinalizadosPorExamen(examenId: string): Promise<IntentoProps[]>;
  reabrir(id: string, nuevoTiempoLimite: Date, actorId: string): Promise<IntentoProps>;
}
