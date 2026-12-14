import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExamenesService } from '../../../core/services/examenes';
import { UsuariosService } from '../../../core/services/usuarios';

interface Metricas {
  examenes: number;
  publicados: number;
  borradores: number;
  docentes: number;
  docentesActivos: number;
}

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink],
  templateUrl: './dashboard-page.html',
})
export class DashboardPage {
  private readonly examenesSvc = inject(ExamenesService);
  private readonly usuariosSvc = inject(UsuariosService);

  readonly error = signal<string | null>(null);
  private readonly metricas = signal<Metricas | null>(null);

  readonly accesos = [
    { to: '/admin/examenes', title: 'Exámenes', desc: 'Crear, editar, duplicar y publicar.' },
    { to: '/admin/usuarios', title: 'Usuarios', desc: 'Registrar docentes y administradores.' },
    { to: '/admin/asignacion', title: 'Asignación', desc: 'Asignar exámenes individual o masivamente.' },
    { to: '/admin/reportes', title: 'Reportes', desc: 'Descargar reportes y ranking.' },
  ];

  constructor() {
    void this.cargar();
  }

  tarjetas() {
    const m = this.metricas();
    return [
      { label: 'Exámenes', valor: m ? m.examenes : '—', hint: m ? `${m.publicados} publicados` : '' },
      { label: 'En borrador', valor: m ? m.borradores : '—', hint: 'Pendientes de publicación' },
      { label: 'Docentes', valor: m ? m.docentes : '—', hint: m ? `${m.docentesActivos} activos` : '' },
      { label: 'Publicados', valor: m ? m.publicados : '—', hint: 'Disponibles para asignar' },
    ];
  }

  private async cargar(): Promise<void> {
    try {
      const [examenes, usuarios] = await Promise.all([
        this.examenesSvc.listar(),
        this.usuariosSvc.listar({ pageSize: 1000 }),
      ]);
      const docentes = usuarios.items.filter((u) => u.rol === 'docente');
      this.metricas.set({
        examenes: examenes.items.length,
        publicados: examenes.items.filter((e) => e.estado === 'publicado').length,
        borradores: examenes.items.filter((e) => e.estado === 'borrador').length,
        docentes: docentes.length,
        docentesActivos: docentes.filter((d) => d.estado === 'activo').length,
      });
    } catch {
      this.error.set('No se pudieron cargar las métricas');
    }
  }
}
