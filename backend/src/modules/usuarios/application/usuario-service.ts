import { DomainError } from "../../../shared/kernel/domain/errors";
import type { Actor, EstadoUsuario, Nivel, Rol } from "../../../shared/kernel/domain/types";
import type { Paginated } from "../../../shared/kernel/application/result";
import { Usuario } from "../domain/usuario";
import type {
  UsuarioCreateData,
  UsuarioFiltro,
  UsuarioRepository,
  UsuarioUpdateData,
} from "../domain/usuario-repository";
import { emailInterno, type IdentityProvider } from "../domain/identity-provider";

/** Casos de uso del contexto auth-usuarios. */
export class UsuarioService {
  constructor(
    private readonly repo: UsuarioRepository,
    private readonly identity: IdentityProvider,
  ) {}

  async crear(actor: Actor, input: UsuarioCreateData & { password: string }): Promise<Usuario> {
    this.requireAdmin(actor);
    if (input.password.length < 4) {
      throw DomainError.validation("La contraseña debe tener al menos 4 caracteres");
    }
    if (input.celular) {
      const existente = await this.repo.findByCelularOrUsuario(input.celular);
      if (existente) throw DomainError.alreadyExists("Ya existe un usuario con ese celular");
    }

    const id = await this.repo.nextId();
    Usuario.create({
      id,
      nombres: input.nombres,
      apellidos: input.apellidos,
      dni: input.dni,
      celular: input.celular,
      usuario: input.usuario,
      firebaseUid: "",
      rol: input.rol,
      nivel: input.nivel,
      estado: "activo",
    });

    const { uid } = await this.identity.crear(emailInterno(input.usuario), input.password, input.rol, id);
    return this.repo.crear(id, input, actor.usuarioId, uid);
  }

  async listar(actor: Actor, filtro: UsuarioFiltro): Promise<Paginated<Usuario>> {
    this.requireAdmin(actor);
    return this.repo.listar(filtro);
  }

  async perfil(actor: Actor): Promise<Usuario> {
    const usuario = await this.repo.findById(actor.usuarioId);
    if (!usuario) throw DomainError.notFound("Usuario no encontrado");
    return usuario;
  }

  async cambiarCredenciales(actor: Actor, input: { usuario?: string; password?: string }): Promise<Usuario> {
    this.requireAdmin(actor);
    const actual = await this.repo.findById(actor.usuarioId);
    if (!actual) throw DomainError.notFound("Usuario no encontrado");
    const props = actual.toPrimitives();

    if (input.usuario && input.usuario !== props.usuario) {
      const existente = await this.repo.findByCelularOrUsuario(input.usuario);
      if (existente && existente.id !== actor.usuarioId) {
        throw DomainError.alreadyExists("El nombre de usuario ya está en uso");
      }
      await this.identity.actualizarEmail(props.firebaseUid, emailInterno(input.usuario));
      await this.repo.actualizar(actor.usuarioId, { usuario: input.usuario }, actor.usuarioId);
    }

    if (input.password) {
      if (input.password.length < 4) {
        throw DomainError.validation("La contraseña debe tener al menos 4 caracteres");
      }
      await this.identity.actualizarPassword(props.firebaseUid, input.password);
    }

    const final = await this.repo.findById(actor.usuarioId);
    if (!final) throw DomainError.notFound("Usuario no encontrado");
    return final;
  }

  async obtener(actor: Actor, id: string): Promise<Usuario> {
    this.requireAdmin(actor);
    const usuario = await this.repo.findById(id);
    if (!usuario) throw DomainError.notFound("Usuario no encontrado");
    return usuario;
  }

  async actualizar(actor: Actor, id: string, data: UsuarioUpdateData & { password?: string }): Promise<Usuario> {
    this.requireAdmin(actor);
    const actual = await this.repo.findById(id);
    if (!actual) throw DomainError.notFound("Usuario no encontrado");
    const props = actual.toPrimitives();

    const { password, ...updateData } = data;

    const usuarioTarget = updateData.usuario ?? props.usuario;
    if (updateData.usuario && updateData.usuario !== props.usuario) {
      const existente = await this.repo.findByCelularOrUsuario(updateData.usuario);
      if (existente && existente.id !== id) {
        throw DomainError.alreadyExists("El nombre de usuario ya está en uso");
      }
    }

    if (password && password.trim().length > 0) {
      if (password.length < 4) {
        throw DomainError.validation("La contraseña debe tener al menos 4 caracteres");
      }
    }

    const { uid } = await this.identity.sincronizarUsuario(
      emailInterno(usuarioTarget),
      password,
      props.rol,
      id,
    );

    let datosAActualizar: UsuarioUpdateData = updateData;
    if (!props.firebaseUid || props.firebaseUid !== uid) {
      datosAActualizar = { ...updateData, firebaseUid: uid };
    }

    if (updateData.estado && updateData.estado !== props.estado) {
      if (props.rol === "admin" && updateData.estado === "inactivo") {
        const activos = await this.repo.countAdminsActivos();
        if (activos <= 1) {
          throw DomainError.precondition("Debe existir al menos un administrador activo");
        }
      }
      await this.identity.setDeshabilitado(uid, updateData.estado === "inactivo");
    }

    return this.repo.actualizar(id, datosAActualizar, actor.usuarioId);
  }

  async cambiarEstado(actor: Actor, id: string, estado: EstadoUsuario): Promise<Usuario> {
    this.requireAdmin(actor);
    const usuario = await this.repo.findById(id);
    if (!usuario) throw DomainError.notFound("Usuario no encontrado");
    if (usuario.rol === "admin" && estado === "inactivo") {
      const activos = await this.repo.countAdminsActivos();
      if (activos <= 1) {
        throw DomainError.precondition("Debe existir al menos un administrador activo");
      }
    }
    await this.identity.setDeshabilitado(usuario.toPrimitives().firebaseUid, estado === "inactivo");
    return this.repo.cambiarEstado(id, estado, actor.usuarioId);
  }

  async eliminar(actor: Actor, id: string): Promise<void> {
    this.requireAdmin(actor);
    const usuario = await this.repo.findById(id);
    if (!usuario) throw DomainError.notFound("Usuario no encontrado");
    await this.identity.setDeshabilitado(usuario.toPrimitives().firebaseUid, true);
    await this.repo.eliminar(id, actor.usuarioId);
  }

  async restaurar(actor: Actor, id: string): Promise<Usuario> {
    this.requireAdmin(actor);
    return this.repo.restaurar(id, actor.usuarioId);
  }

  private requireAdmin(actor: Actor): void {
    if (actor.rol !== "admin") throw DomainError.forbidden();
  }
}

export type { UsuarioCreateData, UsuarioFiltro, UsuarioUpdateData, Nivel, Rol };
