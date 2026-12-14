import { Component, computed, inject, signal, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ExamenesService } from '../../../core/services/examenes';
import { subirImagen } from '../../../core/firebase/firebase';
import type {
  Alternativa,
  ExamenDetalle,
  ModalidadPuntaje,
  Modulo,
  Pregunta,
} from '../../../core/models/models';
import { RichTextEditorComponent } from '../../../shared/ui/rich-text-editor';
import { ModalComponent } from '../../../shared/ui/modal';
import { badgeClass, estadoExamenVariant } from '../../../shared/utils/format';
import { AlertService } from '../../../core/services/alert';

function toLocalInput(val: unknown): string {
  if (!val) return '';
  let d: Date;
  if (typeof val === 'string') d = new Date(val);
  else if (val instanceof Date) d = val;
  else if (typeof val === 'object' && val !== null && '_seconds' in val) {
    d = new Date((val as { _seconds: number })._seconds * 1000);
  } else if (typeof val === 'object' && val !== null && 'seconds' in val) {
    d = new Date((val as { seconds: number }).seconds * 1000);
  } else {
    d = new Date(val as string);
  }
  if (isNaN(d.getTime())) return '';
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

function nuevaAlternativa(): Alternativa {
  return { id: '', texto: '', esCorrecta: false };
}

function nuevaPregunta(moduloId: string): Pregunta {
  return {
    id: '',
    moduloId,
    orden: 0,
    enunciado: '',
    imagenes: [],
    alternativas: [nuevaAlternativa(), nuevaAlternativa()],
  };
}

@Component({
  selector: 'app-examen-editor-page',
  imports: [ReactiveFormsModule, RichTextEditorComponent, ModalComponent],
  templateUrl: './examen-editor-page.html',
})
export class ExamenEditorPage {
  private readonly svc = inject(ExamenesService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly alertService = inject(AlertService);

  readonly examenId = signal<string | null>(null);
  readonly esNuevo = computed(() => {
    const id = this.examenId();
    return !id || id === 'nuevo';
  });
  readonly titulo = computed(() => {
    const v = this.form.controls.nombre.value;
    return this.esNuevo() ? 'Nuevo examen' : v || 'Editar examen';
  });

  readonly estado = signal<string>('borrador');
  readonly modulos = signal<Modulo[]>([]);
  readonly preguntas = signal<Pregunta[]>([]);
  readonly moduloActivo = signal('');
  readonly preguntaEdit = signal<Pregunta | null>(null);
  readonly preguntaError = signal<string | null>(null);
  readonly msg = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly subiendo = signal(false);

  protected readonly badgeClass = badgeClass;
  protected readonly estadoExamenVariant = estadoExamenVariant;

  readonly form = this.fb.nonNullable.group({
    nombre: [''],
    descripcion: [''],
    fechaApertura: [''],
    duracionMinutos: [180],
    modalidadPuntaje: ['modulo' as ModalidadPuntaje],
    constanteExamen: [1],
    numIntentos: [1],
    urlExamen: [''],
    urlSolucionario: [''],
  });

  readonly esPuntajePorModulo = computed(() => true);

  constructor() {
    this.route.paramMap.subscribe((pm) => {
      const id = pm.get('examenId');
      this.examenId.set(id);
      if (id && id !== 'nuevo') void this.cargar(id);
    });
  }

  filtradas(): Pregunta[] {
    const mod = this.moduloActivo();
    return mod ? this.preguntas().filter((p) => p.moduloId === mod) : this.preguntas();
  }

  getNombreModulo(moduloId: string): string {
    const m = this.modulos().find((x) => x.id === moduloId);
    return m?.nombre || 'Módulo asignado';
  }

  private async cargar(id: string): Promise<void> {
    const det: ExamenDetalle = await this.svc.obtener(id);
    this.form.patchValue({
      nombre: det.nombre,
      descripcion: det.descripcion,
      fechaApertura: toLocalInput(det.fechaApertura),
      duracionMinutos: det.duracionMinutos,
      modalidadPuntaje: 'modulo',
      constanteExamen: det.constanteExamen ?? 1,
      numIntentos: det.numIntentos,
      urlExamen: det.urlExamen ?? '',
      urlSolucionario: det.urlSolucionario ?? '',
    });
    this.estado.set(det.estado);
    this.modulos.set(det.modulos);
    this.preguntas.set(det.preguntas);
    if (!this.moduloActivo() && det.modulos[0]) {
      this.moduloActivo.set(det.modulos[0].id);
    }
    this.cdr.markForCheck();
  }

  volver(): void {
    void this.router.navigate(['/admin/examenes']);
  }

  async guardarAtributos(): Promise<void> {
    this.msg.set(null);
    this.error.set(null);
    const v = this.form.getRawValue();

    if (!v.nombre || v.nombre.trim().length === 0) {
      this.alertService.showError({
        titulo: 'Falta título',
        mensaje: 'Por favor, ingresa un nombre para el examen.',
      });
      return;
    }

    if (!v.fechaApertura || v.fechaApertura.trim().length === 0) {
      this.alertService.showError({
        titulo: 'Falta fecha de inicio',
        mensaje: 'Por favor, selecciona la fecha y hora de inicio del examen.',
      });
      return;
    }

    const d = new Date(v.fechaApertura);
    if (isNaN(d.getTime())) {
      this.alertService.showError({
        titulo: 'Fecha inválida',
        mensaje: 'La fecha y hora de inicio seleccionada no es válida.',
      });
      return;
    }

    const payload = {
      nombre: v.nombre.trim(),
      descripcion: v.descripcion.trim(),
      fechaApertura: d.toISOString(),
      duracionMinutos: Number(v.duracionMinutos),
      modalidadPuntaje: 'modulo' as ModalidadPuntaje,
      constanteExamen: null,
      numIntentos: Number(v.numIntentos),
      urlExamen: v.urlExamen?.trim() ? v.urlExamen.trim() : null,
      urlSolucionario: v.urlSolucionario?.trim() ? v.urlSolucionario.trim() : null,
    };

    try {
      this.alertService.showLoading('Guardando examen', 'Sincronizando configuración general...');
      if (this.esNuevo()) {
        const creado = await this.svc.crear(payload);
        this.alertService.close();
        this.examenId.set(creado.id);
        await this.router.navigate(['/admin/examenes', creado.id], { replaceUrl: true });
        await this.cargar(creado.id);
      } else {
        await this.svc.actualizar({ examenId: this.examenId()!, ...payload });
        this.alertService.close();
        this.msg.set('Cambios guardados');
      }
    } catch {
      this.alertService.showError({
        titulo: 'Error al guardar',
        mensaje: 'No se pudieron guardar los atributos del examen. Revisa tu conexión y que los enlaces sean URLs válidas.'
      });
      this.error.set('No se pudieron guardar los atributos');
    }
  }

  agregarModulo(): void {
    this.modulos.update((m) => [...m, { id: '', nombre: '', orden: m.length, constante: 1 }]);
  }

  quitarModulo(i: number): void {
    this.modulos.update((m) => m.filter((_, j) => j !== i));
  }

  setModuloNombre(i: number, event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    this.modulos.update((m) => m.map((x, j) => (j === i ? { ...x, nombre: valor } : x)));
  }

  setModuloConstante(i: number, event: Event): void {
    const valor = Number((event.target as HTMLInputElement).value);
    this.modulos.update((m) => m.map((x, j) => (j === i ? { ...x, constante: isNaN(valor) ? 1 : valor } : x)));
  }

  async guardarModulos(): Promise<void> {
    if (this.esNuevo()) return;
    this.error.set(null);
    try {
      this.alertService.showLoading('Guardando módulos', 'Aplicando estructura al examen...');
      const actualizado = await this.svc.guardarModulos(this.examenId()!, this.modulos());
      this.modulos.set(actualizado.modulos);
      this.alertService.close();
      this.msg.set('Módulos guardados');
    } catch {
      this.alertService.showError({
        titulo: 'Error al guardar módulos',
        mensaje: 'No se pudieron sincronizar los cambios en la estructura.'
      });
      this.error.set('No se pudieron guardar los módulos');
    }
  }

  onModuloActivo(event: Event): void {
    this.moduloActivo.set((event.target as HTMLSelectElement).value);
  }

  nuevaPreguntaModal(): void {
    const mod = this.moduloActivo() || this.modulos()[0]?.id;
    if (mod) {
      this.preguntaError.set(null);
      this.preguntaEdit.set(nuevaPregunta(mod));
    }
  }

  editarPregunta(p: Pregunta): void {
    this.preguntaError.set(null);
    this.preguntaEdit.set(structuredClone(p));
  }

  setPreguntaModulo(event: Event): void {
    const moduloId = (event.target as HTMLSelectElement).value;
    this.preguntaEdit.update((p) => (p ? { ...p, moduloId } : p));
  }

  setEnunciado(html: string): void {
    this.preguntaEdit.update((p) => (p ? { ...p, enunciado: html } : p));
  }

  agregarAlternativa(): void {
    this.preguntaEdit.update((p) => (p ? { ...p, alternativas: [...p.alternativas, nuevaAlternativa()] } : p));
  }

  quitarAlternativa(i: number): void {
    this.preguntaEdit.update((p) => (p ? { ...p, alternativas: p.alternativas.filter((_, j) => j !== i) } : p));
  }

  setAlternativaTexto(i: number, event: Event): void {
    const texto = (event.target as HTMLInputElement).value;
    this.preguntaEdit.update((p) =>
      p ? { ...p, alternativas: p.alternativas.map((a, j) => (j === i ? { ...a, texto } : a)) } : p,
    );
  }

  setCorrecta(i: number): void {
    this.preguntaEdit.update((p) =>
      p ? { ...p, alternativas: p.alternativas.map((a, j) => ({ ...a, esCorrecta: j === i })) } : p,
    );
  }

  quitarImagen(k: number): void {
    this.preguntaEdit.update((p) => (p ? { ...p, imagenes: p.imagenes.filter((_, j) => j !== k) } : p));
  }

  async subirImagenes(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    const examenId = this.examenId();
    if (!files || !examenId) return;
    this.subiendo.set(true);
    this.error.set(null);
    try {
      this.alertService.showLoading('Subiendo imágenes', `Procesando ${files.length} archivo(s)...`);
      const urls: string[] = [];
      for (const file of Array.from(files)) urls.push(await subirImagen(examenId, file));
      this.preguntaEdit.update((p) => (p ? { ...p, imagenes: [...p.imagenes, ...urls] } : p));
      this.alertService.close();
    } catch {
      this.alertService.showError({
        titulo: 'Fallo al subir imágenes',
        mensaje: 'No se pudieron subir las imágenes a Firebase Storage.'
      });
      this.error.set('No se pudieron subir las imágenes a Storage');
    } finally {
      this.subiendo.set(false);
      input.value = '';
    }
  }

  async guardarPregunta(): Promise<void> {
    const p = this.preguntaEdit();
    const examenId = this.examenId();
    if (!p || !examenId) return;
    this.preguntaError.set(null);

    const tieneCorrecta = p.alternativas.some(a => a.esCorrecta);
    if (!tieneCorrecta) {
      this.preguntaError.set('Por favor, selecciona cuál es la respuesta correcta marcando el círculo.');
      return;
    }

    try {
      this.alertService.showLoading('Guardando pregunta', 'Sincronizando con el servidor...');
      await this.svc.guardarPregunta(examenId, p);
      this.preguntaEdit.set(null);
      await this.cargar(examenId);
      this.alertService.close();
    } catch {
      this.alertService.close();
      this.preguntaError.set('Ocurrió un error al guardar. Verifica que el enunciado no esté vacío.');
    }
  }

  eliminarPregunta(preguntaId: string): void {
    const examenId = this.examenId();
    if (!examenId) return;

    this.alertService.showConfirm({
      titulo: '¿Eliminar esta pregunta?',
      mensaje: 'Esta acción no se puede deshacer y los datos se perderán permanentemente.',
      etiqueta: 'Peligro',
      subEtiqueta: 'Eliminación',
      textoConfirmar: 'Sí, eliminar',
      textoCancelar: 'Cancelar',
      onConfirm: async () => {
        this.alertService.showLoading('Eliminando', 'Borrando datos del servidor...');
        await this.svc.eliminarPregunta(examenId, preguntaId);
        await this.cargar(examenId);
        this.alertService.close();
      }
    });
  }
}
