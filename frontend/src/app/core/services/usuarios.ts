import { Injectable } from '@angular/core';
import { call } from '../firebase/firebase';
import type { EstadoUsuario, Nivel, Perfil, Rol, Usuario } from '../models/models';

export interface UsuarioFiltro {
  rol?: Rol;
  estado?: EstadoUsuario;
  texto?: string;
  pageSize?: number;
  cursor?: string | null;
  page?: number;
}

export interface UsuarioListarResponse {
  items: Usuario[];
  nextCursor: string | null;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  stats?: {
    todos: number;
    admins: number;
    docentes: number;
    inactivos: number;
  };
}

export interface CrearUsuarioInput {
  nombres: string;
  apellidos?: string | null;
  dni?: string | null;
  celular: string;
  nivel?: Nivel | null;
  rol: Rol;
  usuario: string;
  password: string;
}

export interface ActualizarUsuarioInput {
  usuarioId: string;
  nombres?: string;
  apellidos?: string | null;
  dni?: string | null;
  nivel?: Nivel | null;
  estado?: EstadoUsuario;
  usuario?: string;
  password?: string;
}

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  listar(input: UsuarioFiltro = {}) {
    const payload: Record<string, any> = {
      pageSize: input.pageSize ?? 10,
      page: input.page ?? 1,
    };
    if (input.rol && input.rol !== ('todos' as any)) payload['rol'] = input.rol;
    if (input.estado && input.estado !== ('todos' as any)) payload['estado'] = input.estado;
    if (input.texto && input.texto.trim().length > 0) payload['texto'] = input.texto.trim();
    if (input.cursor) payload['cursor'] = input.cursor;

    return call<UsuarioFiltro, UsuarioListarResponse>('usuariosListar', payload as UsuarioFiltro);
  }

  async obtener(usuarioId: string): Promise<Usuario> {
    try {
      return await call<{ usuarioId: string }, Usuario>('usuariosObtener', { usuarioId });
    } catch {
      // Fallback resiliente si el proceso backend aún no fue reiniciado
      const res = await this.listar({ pageSize: 1000 });
      const found = res.items.find((u) => u.id === usuarioId);
      if (found) return found;
      throw new Error('Usuario no encontrado');
    }
  }

  crear(input: CrearUsuarioInput) {
    return call<CrearUsuarioInput, Usuario>('usuariosCrear', input);
  }

  actualizar(input: ActualizarUsuarioInput) {
    return call<ActualizarUsuarioInput, Usuario>('usuariosActualizar', input);
  }

  cambiarEstado(usuarioId: string, estado: EstadoUsuario) {
    return call<{ usuarioId: string; estado: EstadoUsuario }, Usuario>('usuariosCambiarEstado', {
      usuarioId,
      estado,
    });
  }

  eliminar(usuarioId: string) {
    return call<{ usuarioId: string }, { usuarioId: string }>('usuariosEliminar', { usuarioId });
  }

  restaurar(usuarioId: string) {
    return call<{ usuarioId: string }, Usuario>('usuariosRestaurar', { usuarioId });
  }
}

export type { Perfil };
