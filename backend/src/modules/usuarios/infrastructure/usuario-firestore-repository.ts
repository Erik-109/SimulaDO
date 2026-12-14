import { db } from "../../../platform/firebase";
import { DomainError } from "../../../shared/kernel/domain/errors";
import { auditCreate, auditRestore, auditSoftDelete, auditUpdate } from "../../../shared/infrastructure/audit-fields";
import { nextId } from "../../../shared/infrastructure/id-generator";
import type { Paginated } from "../../../shared/kernel/application/result";
import { Usuario } from "../domain/usuario";
import type {
  UsuarioCreateData,
  UsuarioFiltro,
  UsuarioRepository,
  UsuarioUpdateData,
} from "../domain/usuario-repository";

const COL = "usuarios";

function toDomain(id: string, data: FirebaseFirestore.DocumentData): Usuario {
  return Usuario.create({
    id,
    nombres: data.nombres,
    apellidos: data.apellidos ?? null,
    dni: data.dni ?? null,
    celular: data.celular ?? null,
    usuario: data.usuario,
    firebaseUid: data.firebaseUid ?? "",
    rol: data.rol,
    nivel: data.nivel ?? null,
    estado: data.estado,
  });
}

interface CacheUsuarios {
  usuarios: Usuario[];
  timestamp: number;
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora en ms

export class UsuarioFirestoreRepository implements UsuarioRepository {
  private cache: CacheUsuarios | null = null;

  nextId(): Promise<string> {
    return nextId("USR");
  }

  private async getCachedUsuarios(): Promise<Usuario[]> {
    const now = Date.now();
    if (this.cache && now - this.cache.timestamp < CACHE_TTL_MS) {
      return this.cache.usuarios;
    }

    const snap = await db
      .collection(COL)
      .where("eliminado", "==", false)
      .orderBy("fechaCreacion", "desc")
      .get();

    const usuarios = snap.docs.map((d) => toDomain(d.id, d.data()));
    this.cache = {
      usuarios,
      timestamp: now,
    };
    return usuarios;
  }

  async findById(id: string): Promise<Usuario | null> {
    if (this.cache && Date.now() - this.cache.timestamp < CACHE_TTL_MS) {
      const match = this.cache.usuarios.find((u) => u.id === id);
      if (match) return match;
    }
    const snap = await db.collection(COL).doc(id).get();
    if (!snap.exists || snap.get("eliminado") === true) return null;
    return toDomain(snap.id, snap.data() as FirebaseFirestore.DocumentData);
  }

  async findByCelularOrUsuario(valor: string): Promise<Usuario | null> {
    if (this.cache && Date.now() - this.cache.timestamp < CACHE_TTL_MS) {
      const match = this.cache.usuarios.find(
        (u) => u.usuario === valor || u.celular === valor,
      );
      if (match) return match;
    }
    const snap = await db
      .collection(COL)
      .where("usuario", "==", valor)
      .where("eliminado", "==", false)
      .limit(1)
      .get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return toDomain(doc.id, doc.data());
  }

  async listar(filtro: UsuarioFiltro): Promise<Paginated<Usuario>> {
    const todos = await this.getCachedUsuarios();

    // 1. Estadísticas globales del sistema para chips
    const stats = {
      todos: todos.length,
      admins: todos.filter((u) => u.rol === "admin").length,
      docentes: todos.filter((u) => u.rol === "docente").length,
      inactivos: todos.filter((u) => u.estado === "inactivo").length,
    };

    // 2. Filtrado en memoria
    let filtrados = todos;

    if (filtro.rol) {
      filtrados = filtrados.filter((u) => u.rol === filtro.rol);
    }
    if (filtro.estado) {
      filtrados = filtrados.filter((u) => u.estado === filtro.estado);
    }
    if (filtro.texto && filtro.texto.trim().length > 0) {
      const q = filtro.texto.trim().toLowerCase();
      filtrados = filtrados.filter((u) => {
        const p = u.toPrimitives();
        const nom = `${p.nombres} ${p.apellidos ?? ""}`.toLowerCase();
        const dni = (p.dni ?? "").toLowerCase();
        const cel = (p.celular ?? "").toLowerCase();
        const usr = (p.usuario ?? "").toLowerCase();
        return nom.includes(q) || dni.includes(q) || cel.includes(q) || usr.includes(q);
      });
    }

    // 3. Paginación por offset (10 por página por defecto)
    const total = filtrados.length;
    const pageSize = filtro.pageSize && filtro.pageSize > 0 ? filtro.pageSize : 10;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.max(1, Math.min(filtro.page ?? 1, totalPages));
    const offset = (page - 1) * pageSize;
    const items = filtrados.slice(offset, offset + pageSize);

    const last = items[items.length - 1];
    const nextCursor = page < totalPages && last ? last.id : null;

    return {
      items,
      nextCursor,
      total,
      page,
      pageSize,
      totalPages,
      stats,
    };
  }

  async crear(id: string, data: UsuarioCreateData, actorId: string, firebaseUid: string): Promise<Usuario> {
    const doc = {
      id,
      nombres: data.nombres,
      apellidos: data.apellidos,
      dni: data.dni,
      celular: data.celular,
      usuario: data.usuario,
      firebaseUid,
      rol: data.rol,
      nivel: data.nivel,
      estado: data.estado,
      ...auditCreate(actorId),
    };
    await db.collection(COL).doc(id).set(doc);
    const u = toDomain(id, doc);

    // Write-through: agregar a la memoria si está cargada
    if (this.cache) {
      this.cache.usuarios.unshift(u);
    }

    return u;
  }

  async actualizar(id: string, data: UsuarioUpdateData, actorId: string): Promise<Usuario> {
    const ref = db.collection(COL).doc(id);
    await ref.set({ ...data, ...auditUpdate(actorId) }, { merge: true });
    const snap = await ref.get();
    if (!snap.exists) throw DomainError.notFound("Usuario no encontrado");
    const u = toDomain(id, snap.data() as FirebaseFirestore.DocumentData);

    // Write-through: actualizar en memoria si está cargada
    if (this.cache) {
      const idx = this.cache.usuarios.findIndex((item) => item.id === id);
      if (idx !== -1) {
        this.cache.usuarios[idx] = u;
      }
    }

    return u;
  }

  async cambiarEstado(id: string, estado: string, actorId: string): Promise<Usuario> {
    return this.actualizar(id, { estado: estado as never }, actorId);
  }

  async eliminar(id: string, actorId: string): Promise<void> {
    await db.collection(COL).doc(id).set(auditSoftDelete(actorId), { merge: true });

    // Write-through: remover de la memoria si está cargada
    if (this.cache) {
      this.cache.usuarios = this.cache.usuarios.filter((u) => u.id !== id);
    }
  }

  async restaurar(id: string, actorId: string): Promise<Usuario> {
    const ref = db.collection(COL).doc(id);
    await ref.set(auditRestore(actorId), { merge: true });
    const snap = await ref.get();
    const u = toDomain(id, snap.data() as FirebaseFirestore.DocumentData);

    // Write-through: reinsertar en memoria
    if (this.cache) {
      this.cache.usuarios.unshift(u);
    }

    return u;
  }

  async countAdminsActivos(): Promise<number> {
    if (this.cache && Date.now() - this.cache.timestamp < CACHE_TTL_MS) {
      return this.cache.usuarios.filter(
        (u) => u.rol === "admin" && u.estado === "activo",
      ).length;
    }
    const snap = await db
      .collection(COL)
      .where("rol", "==", "admin")
      .where("estado", "==", "activo")
      .where("eliminado", "==", false)
      .count()
      .get();
    return snap.data().count;
  }
}
