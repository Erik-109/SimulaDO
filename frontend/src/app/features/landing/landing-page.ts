import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing-page',
  imports: [RouterLink],
  templateUrl: './landing-page.html',
})
export class LandingPage {
  readonly caracteristicas = [
    {
      titulo: 'Simulacros de examen',
      descripcion: 'Crea y administra evaluaciones con preguntas, imágenes y tiempo controlado.',
      icono:
        'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m-6 9 2 2 4-4',
    },
    {
      titulo: 'Panel docente',
      descripcion: 'Revisa intentos, califica respuestas y haz seguimiento del progreso en tiempo real.',
      icono:
        'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 1 0 8 4 4 0 0 1 0-8m14 14v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    },
    {
      titulo: 'Reportes y estadísticas',
      descripcion: 'Genera reportes de resultados en Excel y PDF con un par de clics.',
      icono: 'M12 20V10M18 20V4M6 20v-4',
    },
  ];

  scrollTo(selector: string): void {
    document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
