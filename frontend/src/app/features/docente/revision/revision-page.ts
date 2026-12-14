import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IntentosService } from '../../../core/services/intentos';
import { AlertService } from '../../../core/services/alert';
import type { ExamenDocente, Intento, PreguntaDocente } from '../../../core/models/models';
import { SafeHtmlPipe } from '../../../shared/pipes/safe-html.pipe';

@Component({
  selector: 'app-revision-page',
  imports: [SafeHtmlPipe],
  templateUrl: './revision-page.html',
  styles: [`
    input[type="radio"]:checked {
      background-image: url("data:image/svg+xml,%3csvg viewBox='0 0 16 16' fill='%231d4ed8' xmlns='http://www.w3.org/2000/svg'%3e%3ccircle cx='8' cy='8' r='3'/%3e%3c/svg%3e");
      border-color: #1d4ed8;
    }
    
    .drawer-overlay { opacity: 0; pointer-events: none; transition: opacity 0.3s ease; }
    .drawer-overlay.open { opacity: 1; pointer-events: auto; }
    .drawer-panel { transform: translateX(100%); transition: transform 0.3s ease; }
    .drawer-panel.open { transform: translateX(0); }
  `]
})
export class RevisionPage {
  private readonly svc = inject(IntentosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly alertService = inject(AlertService);

  readonly intento = signal<Intento | null>(null);
  readonly examen = signal<ExamenDocente | null>(null);
  readonly preguntas = signal<any[]>([]); // PreguntaRevision[]
  readonly respuestas = signal<Record<string, string>>({});
  readonly moduloIdx = signal(0);
  
  readonly drawerAbierto = signal(false);

  private intentoId = '';

  readonly modulo = computed(() => this.examen()?.modulos[this.moduloIdx()]);
  readonly preguntasModulo = computed(() => {
    const mod = this.modulo();
    if (!mod) return [];
    return this.preguntas().filter((p) => p.moduloId === mod.id).sort((a, b) => a.orden - b.orden);
  });
  
  readonly totalPreguntas = computed(() => this.preguntas().length);
  readonly esUltimo = computed(() => this.moduloIdx() === (this.examen()?.modulos.length ?? 1) - 1);
  readonly progresoGlobal = signal(100); // En revisión siempre es 100%

  constructor() {
    this.route.paramMap.subscribe((pm) => {
      this.intentoId = pm.get('intentoId') ?? '';
      if (this.intentoId) void this.cargar();
    });
  }

  private async cargar(): Promise<void> {
    try {
      const res = await this.svc.revisar(this.intentoId);
      this.intento.set(res.intento);
      this.examen.set(res.examen);
      this.preguntas.set(res.preguntas);
      
      const mapa: Record<string, string> = {};
      for (const p of res.preguntas) {
        if (p.alternativaMarcadaId) mapa[p.id] = p.alternativaMarcadaId;
      }
      this.respuestas.set(mapa);
      this.alertService.close();
    } catch {
      this.alertService.close();
      this.alertService.showError({
        titulo: 'Error',
        mensaje: 'No se pudo cargar la revisión del examen.'
      });
    }
  }

  estadoPregunta(preguntaId: string): 'correcta' | 'incorrecta' | 'blanco' {
    const p = this.preguntas().find(x => x.id === preguntaId);
    if (!p) return 'blanco';
    if (!p.alternativaMarcadaId) return 'blanco';
    if (p.alternativaMarcadaId === p.alternativaCorrectaId) return 'correcta';
    return 'incorrecta';
  }

  atras(): void {
    this.moduloIdx.update((i) => Math.max(0, i - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  avanzar(): void {
    this.moduloIdx.update((i) => Math.min(i + 1, (this.examen()?.modulos.length ?? 1) - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  
  irAModulo(idx: number, preguntaId?: string): void {
    this.moduloIdx.set(idx);
    this.cerrarDrawer();
    
    if (preguntaId) {
      setTimeout(() => {
        const el = document.getElementById('pregunta-' + preguntaId);
        if (el) {
          const y = el.getBoundingClientRect().top + window.scrollY - 130;
          window.scrollTo({ top: y, behavior: 'smooth' });
        }
      }, 50);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  preguntasDelModulo(moduloId: string): any[] {
    return this.preguntas().filter(p => p.moduloId === moduloId).sort((a,b) => a.orden - b.orden);
  }

  abrirDrawer(): void {
    this.drawerAbierto.set(true);
    document.body.style.overflow = 'hidden';
  }

  cerrarDrawer(): void {
    this.drawerAbierto.set(false);
    document.body.style.overflow = '';
  }

  salir(): void {
    void this.router.navigate(['/docente']);
  }
}
