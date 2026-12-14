import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IntentosService } from '../../../core/services/intentos';
import { AlertService } from '../../../core/services/alert';
import type { ExamenDocente, Intento, PreguntaDocente } from '../../../core/models/models';
import { SafeHtmlPipe } from '../../../shared/pipes/safe-html.pipe';
import { AlertModalComponent } from '../../../shared/ui/alert-modal/alert-modal';
import { segundosATexto } from '../../../shared/utils/format';

@Component({
  selector: 'app-examen-runner-page',
  imports: [SafeHtmlPipe, AlertModalComponent],
  templateUrl: './examen-runner-page.html',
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
export class ExamenRunnerPage {
  private readonly svc = inject(IntentosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly alertService = inject(AlertService);

  readonly intento = signal<Intento | null>(null);
  readonly examen = signal<ExamenDocente | null>(null);
  readonly respuestas = signal<Record<string, string>>({});
  readonly moduloIdx = signal(0);
  readonly restante = signal(0);
  readonly aviso = signal<string | null>(null);

  // Nuevas señales UI
  readonly drawerAbierto = signal(false);
  readonly estadoGuardado = signal<'Guardado automáticamente' | 'Guardando...'>('Guardado automáticamente');
  readonly confirmacion = signal<{ titulo: string; mensaje: string; onConfirm: () => void } | null>(null);

  private intentoId = '';
  private finRef = 0;
  private avisado15 = false;
  private avisado5 = false;
  private concluido = false;
  private timer?: ReturnType<typeof setInterval>;

  protected readonly segundosATexto = segundosATexto;

  readonly modulo = computed(() => this.examen()?.modulos[this.moduloIdx()]);
  readonly preguntasModulo = computed(() => {
    const ex = this.examen();
    const mod = this.modulo();
    if (!ex || !mod) return [];
    return ex.preguntas.filter((p) => p.moduloId === mod.id).sort((a, b) => a.orden - b.orden);
  });
  readonly totalPreguntas = computed(() => this.examen()?.preguntas.length ?? 0);
  readonly respondidas = computed(() => Object.keys(this.respuestas()).length);
  readonly esUltimo = computed(() => this.moduloIdx() === (this.examen()?.modulos.length ?? 1) - 1);
  readonly progresoGlobal = computed(() => {
    const total = this.totalPreguntas();
    if (total === 0) return 0;
    return (this.respondidas() / total) * 100;
  });

  constructor() {
    this.route.paramMap.subscribe((pm) => {
      this.intentoId = pm.get('intentoId') ?? '';
      if (this.intentoId) void this.cargar();
    });
  }

  private async cargar(): Promise<void> {
    try {
      const res = await this.svc.obtenerEnProceso(this.intentoId);
      this.intento.set(res.intento);
      this.examen.set(res.examen);
      this.restante.set(res.tiempoRestanteSegundos);
      this.finRef = Date.now() + res.tiempoRestanteSegundos * 1000;
      const mapa: Record<string, string> = {};
      for (const r of res.respuestas) if (r.alternativaId) mapa[r.preguntaId] = r.alternativaId;
      this.respuestas.set(mapa);
      this.iniciarTimer();
      this.alertService.close();
    } catch (e) {
      this.alertService.close();
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('finalizó por tiempo')) {
        this.alertService.showInfo({
          titulo: 'Tiempo agotado',
          mensaje: 'El tiempo del examen finalizó. Tu intento fue registrado con las respuestas guardadas.'
        });
        await this.router.navigate(['/docente']);
        return;
      }
      this.alertService.showError({
        titulo: 'Error',
        mensaje: 'No se pudo cargar el examen. Por favor intenta nuevamente.'
      });
    }
  }

  private iniciarTimer(): void {
    this.timer = setInterval(() => {
      const seg = Math.max(0, Math.floor((this.finRef - Date.now()) / 1000));
      this.restante.set(seg);
      if (seg <= 900 && !this.avisado15) {
        this.avisado15 = true;
        this.aviso.set('Faltan 15 minutos para que finalice el examen.');
      }
      if (seg <= 300 && !this.avisado5) {
        this.avisado5 = true;
        this.aviso.set('Faltan 5 minutos para que finalice el examen.');
      }
      if (seg <= 0) void this.finalizar('tiempo');
    }, 1000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    document.body.style.overflow = '';
  }

  async marcar(preguntaId: string, alternativaId: string): Promise<void> {
    this.respuestas.update((r) => ({ ...r, [preguntaId]: alternativaId }));
    this.estadoGuardado.set('Guardando...');
    try {
      await this.svc.guardarRespuesta(this.intentoId, preguntaId, alternativaId);
    } catch {
      /* se reintenta al finalizar */
    } finally {
      this.estadoGuardado.set('Guardado automáticamente');
    }
  }


  atras(): void {
    this.moduloIdx.update((i) => Math.max(0, i - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  avanzar(): void {
    const faltan = this.preguntasModulo().filter((p) => !this.respuestas()[p.id]).length;
    if (faltan > 0) {
      this.confirmacion.set({
        titulo: 'Preguntas sin responder',
        mensaje: `Tienes ${faltan} pregunta(s) sin responder en este módulo. ¿Deseas avanzar de todas formas?`,
        onConfirm: () => {
          this.confirmacion.set(null);
          this.ejecutarAvanzar();
        }
      });
      return;
    }
    this.ejecutarAvanzar();
  }

  private ejecutarAvanzar(): void {
    this.moduloIdx.update((i) => Math.min(i + 1, (this.examen()?.modulos.length ?? 1) - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  
  irAModulo(idx: number, preguntaId?: string): void {
    this.moduloIdx.set(idx);
    this.cerrarDrawer();
    
    if (preguntaId) {
      // Usamos setTimeout para esperar que Angular renderice el nuevo módulo si cambió
      setTimeout(() => {
        const el = document.getElementById('pregunta-' + preguntaId);
        if (el) {
          const y = el.getBoundingClientRect().top + window.scrollY - 130; // offset por el header fijo
          window.scrollTo({ top: y, behavior: 'smooth' });
        }
      }, 50);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  preguntasDelModulo(moduloId: string): PreguntaDocente[] {
    return this.examen()?.preguntas.filter(p => p.moduloId === moduloId).sort((a,b) => a.orden - b.orden) ?? [];
  }

  abrirDrawer(): void {
    this.drawerAbierto.set(true);
    document.body.style.overflow = 'hidden';
  }

  cerrarDrawer(): void {
    this.drawerAbierto.set(false);
    document.body.style.overflow = '';
  }

  private async finalizar(motivo: 'manual' | 'tiempo'): Promise<void> {
    if (this.concluido) return;
    this.concluido = true;
    if (this.timer) clearInterval(this.timer);
    this.alertService.showLoading(
      motivo === 'tiempo' ? 'Tiempo finalizado' : 'Finalizando examen',
      'Enviando respuestas y calculando resultados...'
    );
    try {
      await this.svc.finalizar(this.intentoId, motivo);
    } catch {
      this.alertService.close();
      this.alertService.showError({
        titulo: 'Error al finalizar',
        mensaje: 'Ocurrió un error al enviar el examen. Por favor intenta nuevamente.'
      });
      this.concluido = false;
      return;
    }
    await this.router.navigate(['/docente'], { replaceUrl: true });
  }

  finalizarManual(): void {
    const sinResponder = this.totalPreguntas() - this.respondidas();
    const msg =
      sinResponder > 0
        ? `Tienes ${sinResponder} pregunta(s) sin responder en total. ¿Seguro que deseas finalizar el examen?`
        : '¿Seguro que deseas finalizar el examen?';
    
    this.confirmacion.set({
      titulo: 'Finalizar examen',
      mensaje: msg,
      onConfirm: () => {
        this.confirmacion.set(null);
        void this.finalizar('manual');
      }
    });
  }

  readonly confirmSalirModal = signal(false);

  solicitarSalir(): void {
    this.confirmSalirModal.set(true);
  }

  cancelarSalir(): void {
    this.confirmSalirModal.set(false);
  }

  async confirmarSalir(): Promise<void> {
    this.confirmSalirModal.set(false);
    if (this.timer) {
      clearInterval(this.timer);
    }
    await this.router.navigate(['/docente']);
  }

  salir(): void {
    this.solicitarSalir();
  }
}
