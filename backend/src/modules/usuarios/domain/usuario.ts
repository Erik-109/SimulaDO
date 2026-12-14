import { DomainError } from "../../../shared/kernel/domain/errors";
import type { EstadoUsuario, Nivel, Rol } from "../../../shared/kernel/domain/types";

export interface UsuarioProps {
  id: string;
  nombres: string;
  apellidos: string | null;
  dni: string | null;
  celular: string | null;
  usuario: string;
  firebaseUid: string;
  rol: Rol;
  nivel: Nivel | null;
  estado: EstadoUsuario;
}

const CELULAR_REGEX = /^9\d{8}$/;

/** Agregado Usuario. Invariantes de negocio del contexto auth-usuarios. */
export class Usuario {
  private constructor(private readonly props: UsuarioProps) {}

  static create(props: UsuarioProps): Usuario {
    Usuario.validar(props);
    return new Usuario(props);
  }

  private static validar(p: UsuarioProps): void {
    if (!p.nombres || p.nombres.trim().length === 0) {
      throw DomainError.validation("Los nombres son obligatorios");
    }
    if (p.rol === "docente") {
      if (!p.celular || !CELULAR_REGEX.test(p.celular)) {
        throw DomainError.validation("El celular debe tener 9 dígitos e iniciar en 9");
      }
      if (!p.nivel) {
        throw DomainError.validation("El nivel es obligatorio para docentes");
      }
    }
  }

  get id() { return this.props.id; }
  get rol() { return this.props.rol; }
  get estado() { return this.props.estado; }
  get celular() { return this.props.celular; }
  get usuario() { return this.props.usuario; }

  toPrimitives(): UsuarioProps {
    return { ...this.props };
  }

  puedeIniciarSesion(): boolean {
    return this.props.estado === "activo";
  }
}
