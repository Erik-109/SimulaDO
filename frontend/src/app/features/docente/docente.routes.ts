import { Routes } from '@angular/router';
import { DocenteLayout } from './docente-layout';

export const DOCENTE_ROUTES: Routes = [
  {
    path: '',
    component: DocenteLayout,
    children: [
      {
        path: '',
        loadComponent: () => import('./panel/panel-page').then((m) => m.PanelPage),
      },
    ],
  },
  {
    path: 'revision/:intentoId',
    loadComponent: () => import('./revision/revision-page').then((m) => m.RevisionPage),
  },
  {
    path: 'intento/:intentoId',
    loadComponent: () => import('./examen/examen-runner-page').then((m) => m.ExamenRunnerPage),
  },
];
