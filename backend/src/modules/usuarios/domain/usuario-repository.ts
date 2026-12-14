import type { PageQuery, Paginated } from "../../../shared/kernel/application/result";
import type { EstadoUsuario, Nivel, Rol } from "../../../shared/kernel/domain/types";
import type { Usuario, UsuarioProps } from "./usuario";

export interface UsuarioCreateData {
  nombres: string;
  apellidos: string | null;
  dni: string | null;
  celular: string | null;
  usuario: string;
  rol: Rol;
  nivel: Nivel | null;
  estado: EstadoUsuario;
}

export interface UsuarioUpdateData {
  nombres?: string;
  apellidos?: string | null;
  dni?: string | null;
  nivel?: Nivel | null;
  estado?: EstadoUsuario;
  usuario?: string;
  firebaseUid?: string;
}

export interface UsuarioFiltro extends PageQuery {
  rol?: Rol;
  estado?: EstadoUsuario;
  texto?: string;
}

/** Puerto de persistencia del agregado Usuario (implementado en infrastructure). */
export interface UsuarioRepository {
  nextId(): Promise<string>;
  findById(id: string): Promise<Usuario | null>;
  findByCelularOrUsuario(valor: string): Promise<Usuario | null>;
  listar(filtro: UsuarioFiltro): Promise<Paginated<Usuario>>;
  crear(id: string, data: UsuarioCreateData, actorId: string, firebaseUid: string): Promise<Usuario>;
  actualizar(id: string, data: UsuarioUpdateData, actorId: string): Promise<Usuario>;
  cambiarEstado(id: string, estado: EstadoUsuario, actorId: string): Promise<Usuario>;
  eliminar(id: string, actorId: string): Promise<void>;
  restaurar(id: string, actorId: string): Promise<Usuario>;
  countAdminsActivos(): Promise<number>;
}

export type { UsuarioProps };
