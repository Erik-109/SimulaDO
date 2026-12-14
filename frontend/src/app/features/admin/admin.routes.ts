import { Routes } from '@angular/router';
import { AdminLayout } from './admin-layout';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayout,
    children: [
      {
        path: '',
        loadComponent: () => import('./dashboard/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'examenes',
        loadComponent: () => import('./examenes/examen-list-page').then((m) => m.ExamenListPage),
      },
      {
        path: 'examenes/:examenId',
        loadComponent: () => import('./examenes/examen-editor-page').then((m) => m.ExamenEditorPage),
      },
      {
        path: 'extractor-pdf',
        loadComponent: () => import('./extractor-pdf/extractor-pdf-page').then((m) => m.ExtractorPdfPage),
      },
      {
        path: 'usuarios',
        loadComponent: () => import('./usuarios/usuario-list-page').then((m) => m.UsuarioListPage),
      },
      {
        path: 'usuarios/:id/detalle',
        loadComponent: () => import('./usuarios/usuario-detalle-page').then((m) => m.UsuarioDetallePage),
      },
      {
        path: 'usuarios/detalle/:id',
        redirectTo: 'usuarios/:id/detalle',
      },
      {
        path: 'asignacion',
        loadComponent: () => import('./asignacion/asignacion-page').then((m) => m.AsignacionPage),
      },
      {
        path: 'asignacion/masiva',
        loadComponent: () => import('./asignacion/asignacion-masiva-page').then((m) => m.AsignacionMasivaPage),
      },
      {
        path: 'reportes',
        loadComponent: () => import('./reportes/reportes-page').then((m) => m.ReportesPage),
      },
      {
        path: 'configuracion',
        loadComponent: () => import('./configuracion/configuracion-page').then((m) => m.ConfiguracionPage),
      },
      {
        path: 'reseteo',
        loadComponent: () => import('./reseteo/reseteo-page').then((m) => m.ReseteoPage),
      },
    ],
  },
];
