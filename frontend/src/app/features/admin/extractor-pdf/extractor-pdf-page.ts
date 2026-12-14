import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../shared/ui/modal';
import { RichTextEditorComponent } from '../../../shared/ui/rich-text-editor';
import { AlertService } from '../../../core/services/alert';
import { subirImagenBancoPreguntas } from '../../../core/firebase/firebase';
import {
  ExtractorPdfService,
  PreguntaExtraida,
  AlternativaExtraida,
  ExamenDigitalizado,
} from '../../../core/services/extractor-pdf';

@Component({
  selector: 'app-extractor-pdf-page',
  imports: [CommonModule, FormsModule, ModalComponent, RichTextEditorComponent],
  templateUrl: './extractor-pdf-page.html',
})
export class ExtractorPdfPage implements OnInit {
  private readonly extractorSvc = inject(ExtractorPdfService);
  private readonly alertSvc = inject(AlertService);

  // Manejador de subida directa a Storage para el RichTextEditor
  readonly subirImagenBanco = async (file: File): Promise<string> => {
    const examenFolder = this.examenIdActual() || 'extractor_temp';
    return await subirImagenBancoPreguntas(examenFolder, file);
  };

  // Estados principales de la vista
  readonly vista = signal<'catalogo' | 'revision'>('catalogo');
  readonly modalSubida = signal<boolean>(false);
  readonly modalClaveRapida = signal<boolean>(false);
  readonly arrastrando = signal<boolean>(false);
  readonly cargandoLista = signal<boolean>(false);

  // Estado del Modal de Edición Enriquecida de Pregunta
  readonly preguntaEdit = signal<PreguntaExtraida | null>(null);
  readonly preguntaEditIndex = signal<number>(-1);

  // Archivo seleccionado y datos extraídos
  readonly examenIdActual = signal<string | null>(null);
  readonly archivo = signal<File | null>(null);
  readonly nombreExamen = signal<string>('');
  readonly paginas = signal<number>(0);
  readonly preguntas = signal<PreguntaExtraida[]>([]);
  readonly examenes = signal<ExamenDigitalizado[]>([]);

  // Filtro de búsqueda en la revisión
  readonly busquedaRevision = signal<string>('');

  // Computados
  readonly totalPreguntas = computed(() => this.preguntas().length);
  readonly totalConImagenes = computed(
    () =>
      this.preguntas().filter(
        (p) =>
          p.tieneImagen ||
          (p.imagenes && p.imagenes.length > 0) ||
          (typeof p.enunciado === 'string' && p.enunciado.includes('<img')),
      ).length,
  );
  readonly totalConCorrecta = computed(
    () => this.preguntas().filter((p) => p.alternativas.some((a) => a.esCorrecta)).length,
  );
  readonly totalSinCorrecta = computed(
    () => this.preguntas().filter((p) => !p.alternativas.some((a) => a.esCorrecta)).length,
  );
  readonly porcentajeCompletado = computed(() =>
    this.totalPreguntas() > 0
      ? Math.round((this.totalConCorrecta() / this.totalPreguntas()) * 100)
      : 0,
  );
  readonly preguntasFiltradas = computed(() => {
    const q = this.busquedaRevision().trim().toLowerCase();
    if (!q) return this.preguntas();
    return this.preguntas().filter(
      (p) =>
        p.numero.toString().includes(q) ||
        p.enunciado.toLowerCase().includes(q) ||
        p.alternativas.some((a) => a.texto.toLowerCase().includes(q)),
    );
  });

  async ngOnInit(): Promise<void> {
    await this.cargarExamenes();
  }

  async cargarExamenes(): Promise<void> {
    this.cargandoLista.set(true);
    try {
      const lista = await this.extractorSvc.listarExamenes();
      this.examenes.set(lista);
    } catch {
      this.examenes.set([]);
    } finally {
      this.cargandoLista.set(false);
    }
  }

  abrirModal(): void {
    this.archivo.set(null);
    this.modalSubida.set(true);
  }

  cerrarModal(): void {
    this.modalSubida.set(false);
    this.archivo.set(null);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.setArchivo(input.files[0]);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.arrastrando.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.arrastrando.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.arrastrando.set(false);
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      const file = event.dataTransfer.files[0];
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        this.setArchivo(file);
      } else {
        this.alertSvc.showWarning({
          titulo: 'Formato no válido',
          mensaje: 'Solo se admiten documentos en formato PDF (.pdf).',
        });
      }
    }
  }

  setArchivo(file: File): void {
    this.archivo.set(file);
    const nombreLimpio = file.name.replace(/\.pdf$/i, '').replace(/[-_]/g, ' ');
    this.nombreExamen.set(nombreLimpio);
  }

  quitarArchivo(): void {
    this.archivo.set(null);
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  async iniciarExtraccion(): Promise<void> {
    const file = this.archivo();
    if (!file) {
      this.alertSvc.showWarning({
        titulo: 'Archivo requerido',
        mensaje: 'Por favor selecciona o arrastra un archivo PDF de examen.',
      });
      return;
    }

    this.alertSvc.showLoading(
      'Extrayendo preguntas del PDF',
      'Analizando páginas, ordenando secuencia de lectura y segmentando preguntas con alternativas...',
    );

    try {
      const resultado = await this.extractorSvc.extraerPdf(file);
      this.alertSvc.close();

      if (!resultado.preguntas || resultado.preguntas.length === 0) {
        this.alertSvc.showWarning({
          titulo: 'Sin preguntas detectadas',
          mensaje:
            'No se lograron detectar preguntas estructuradas en este PDF. Asegúrate de que contenga texto seleccionable (no sea solo imagen escaneada).',
        });
        return;
      }

      this.examenIdActual.set(null);
      this.preguntas.set(resultado.preguntas);
      this.paginas.set(resultado.pages);
      this.modalSubida.set(false);
      this.vista.set('revision');
    } catch (err: any) {
      this.alertSvc.close();
      this.alertSvc.showError({
        titulo: 'Error en la Extracción',
        mensaje: err.message || 'Ocurrió un error al procesar el archivo PDF.',
      });
    }
  }

  // Métodos de edición en la vista de revisión
  setCorrecta(pregunta: PreguntaExtraida, altIndex: number): void {
    this.preguntas.update((list) => {
      const idx = list.findIndex((p) => p.numero === pregunta.numero);
      if (idx < 0) return list;
      const copia = [...list];
      const p = { ...copia[idx] };
      p.alternativas = p.alternativas.map((alt, idxAlt) => ({
        ...alt,
        esCorrecta: idxAlt === altIndex,
      }));
      copia[idx] = p;
      return copia;
    });
  }

  agregarAlternativa(preguntaIndex: number): void {
    this.preguntas.update((list) => {
      const copia = [...list];
      const p = { ...copia[preguntaIndex] };
      const letras = ['A', 'B', 'C', 'D', 'E', 'F'];
      const siguienteLetra = letras[p.alternativas.length] || 'X';
      const nuevaAlt: AlternativaExtraida = {
        id: `alt_${p.numero}_${siguienteLetra}`,
        letra: siguienteLetra,
        texto: '',
        esCorrecta: false,
      };
      p.alternativas = [...p.alternativas, nuevaAlt];
      copia[preguntaIndex] = p;
      return copia;
    });
  }

  eliminarAlternativa(preguntaIndex: number, altIndex: number): void {
    this.preguntas.update((list) => {
      const copia = [...list];
      const p = { ...copia[preguntaIndex] };
      const alts = [...p.alternativas];
      alts.splice(altIndex, 1);
      p.alternativas = alts;
      copia[preguntaIndex] = p;
      return copia;
    });
  }

  eliminarPregunta(pregunta: PreguntaExtraida): void {
    this.preguntas.update((list) => list.filter((p) => p.numero !== pregunta.numero));
  }

  nuevaPregunta(): void {
    const list = this.preguntas();
    const siguienteNum = list.length > 0 ? Math.max(...list.map((p) => p.numero)) + 1 : 1;
    const nueva: PreguntaExtraida = {
      numero: siguienteNum,
      enunciado: '',
      tieneImagen: false,
      imagenes: [],
      alternativas: [
        { id: `alt_${siguienteNum}_A`, letra: 'A', texto: '', esCorrecta: false },
        { id: `alt_${siguienteNum}_B`, letra: 'B', texto: '', esCorrecta: false },
        { id: `alt_${siguienteNum}_C`, letra: 'C', texto: '', esCorrecta: false },
      ],
    };
    this.preguntas.update((l) => [...l, nueva]);
    this.abrirModalEdicion(nueva);
  }

  tieneRespuestaCorrecta(p: PreguntaExtraida): boolean {
    return p.alternativas.some((a) => a.esCorrecta);
  }

  getLetraCorrecta(p: PreguntaExtraida): string {
    const c = p.alternativas.find((a) => a.esCorrecta);
    return c ? c.letra : '';
  }

  // Métodos de Navegación Rápida y Scroll
  irAlInicio(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  irAlFinal(): void {
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  }

  irASiguientePendiente(): void {
    const pendiente = this.preguntas().find((p) => !p.alternativas.some((a) => a.esCorrecta));
    if (pendiente) {
      this.irAPregunta(pendiente.numero);
    } else {
      this.alertSvc.showInfo({
        titulo: '¡Revisión completa!',
        mensaje: 'Todas las preguntas ya tienen su respuesta correcta asignada.',
      });
    }
  }

  irAPregunta(numero: number): void {
    const el = document.getElementById('pregunta-card-' + numero);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-4', 'ring-primary/50');
      setTimeout(() => el.classList.remove('ring-4', 'ring-primary/50'), 1600);
    }
  }

  onSelectSaltarPregunta(event: Event): void {
    const sel = event.target as HTMLSelectElement;
    const num = parseInt(sel.value, 10);
    if (num) {
      this.irAPregunta(num);
      sel.value = '';
    }
  }

  // Modal de Asignación Rápida de Clave
  abrirModalClaveRapida(): void {
    this.modalClaveRapida.set(true);
  }

  cerrarModalClaveRapida(): void {
    this.modalClaveRapida.set(false);
  }

  setCorrectaPorSelect(pregunta: PreguntaExtraida, event: Event): void {
    const sel = event.target as HTMLSelectElement;
    const letra = (sel.value || '').trim().toUpperCase();
    this.preguntas.update((list) => {
      const idx = list.findIndex((p) => p.numero === pregunta.numero);
      if (idx < 0) return list;
      const copia = [...list];
      const p = { ...copia[idx] };
      p.alternativas = p.alternativas.map((alt) => ({
        ...alt,
        esCorrecta: letra !== '' && alt.letra.toUpperCase() === letra,
      }));
      copia[idx] = p;
      return copia;
    });
  }

  // Métodos del Modal de Edición Enriquecida
  abrirModalEdicion(pregunta: PreguntaExtraida): void {
    const idx = this.preguntas().findIndex((p) => p.numero === pregunta.numero);
    if (idx < 0) return;
    const clone: PreguntaExtraida = {
      ...pregunta,
      imagenes: pregunta.imagenes ? [...pregunta.imagenes] : [],
      alternativas: pregunta.alternativas.map((a) => ({ ...a })),
    };
    this.preguntaEdit.set(clone);
    this.preguntaEditIndex.set(idx);
  }

  cerrarModalEdicion(): void {
    this.preguntaEdit.set(null);
    this.preguntaEditIndex.set(-1);
  }

  setEnunciadoEdit(texto: string): void {
    const cur = this.preguntaEdit();
    if (cur) {
      this.preguntaEdit.set({ ...cur, enunciado: texto });
    }
  }

  setCorrectaEdit(altIndex: number): void {
    const cur = this.preguntaEdit();
    if (!cur) return;
    const alts = cur.alternativas.map((a, idx) => ({
      ...a,
      esCorrecta: idx === altIndex,
    }));
    this.preguntaEdit.set({ ...cur, alternativas: alts });
  }

  setAlternativaTextoEdit(altIndex: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const cur = this.preguntaEdit();
    if (!cur) return;
    const alts = [...cur.alternativas];
    alts[altIndex] = { ...alts[altIndex], texto: input.value };
    this.preguntaEdit.set({ ...cur, alternativas: alts });
  }

  agregarAlternativaEdit(): void {
    const cur = this.preguntaEdit();
    if (!cur) return;
    const letras = ['A', 'B', 'C', 'D', 'E', 'F'];
    const siguienteLetra = letras[cur.alternativas.length] || 'X';
    const nuevaAlt: AlternativaExtraida = {
      id: `alt_${cur.numero}_${siguienteLetra}`,
      letra: siguienteLetra,
      texto: '',
      esCorrecta: false,
    };
    this.preguntaEdit.set({
      ...cur,
      alternativas: [...cur.alternativas, nuevaAlt],
    });
  }

  eliminarAlternativaEdit(altIndex: number): void {
    const cur = this.preguntaEdit();
    if (!cur) return;
    const alts = [...cur.alternativas];
    alts.splice(altIndex, 1);
    this.preguntaEdit.set({ ...cur, alternativas: alts });
  }

  insertarTagGrafico(): void {
    const cur = this.preguntaEdit();
    if (!cur) return;
    const tag = '\n<p><strong>[FIGURA / GRÁFICO / TABLA DETECTADO EN EL PDF]</strong></p>\n';
    const nuevo = cur.enunciado ? cur.enunciado + tag : tag;
    this.preguntaEdit.set({ ...cur, enunciado: nuevo, tieneImagen: true });
  }

  guardarEdicionPregunta(): void {
    const edited = this.preguntaEdit();
    const idx = this.preguntaEditIndex();
    if (edited && idx >= 0) {
      const tieneImgTag = typeof edited.enunciado === 'string' && edited.enunciado.includes('<img');
      const tieneTag =
        typeof edited.enunciado === 'string' &&
        edited.enunciado.includes('[FIGURA / GRÁFICO / TABLA DETECTADO EN EL PDF]');
      const tieneImagenesList = Array.isArray(edited.imagenes) && edited.imagenes.length > 0;
      edited.tieneImagen = tieneImgTag || tieneTag || tieneImagenesList || !!edited.tieneImagen;
      this.preguntas.update((list) => {
        const copia = [...list];
        copia[idx] = edited;
        return copia;
      });
    }
    this.cerrarModalEdicion();
  }

  volverAlCatalogo(): void {
    this.vista.set('catalogo');
    this.archivo.set(null);
    this.examenIdActual.set(null);
  }

  async cargarExamenDigitalizado(examen: ExamenDigitalizado): Promise<void> {
    this.alertSvc.showLoading(
      'Cargando examen',
      `Obteniendo las preguntas de '${examen.nombre}' desde Firestore...`,
    );

    try {
      const preguntas = await this.extractorSvc.obtenerPreguntasExamen(examen.id);
      this.alertSvc.close();

      if (preguntas.length === 0) {
        this.alertSvc.showWarning({
          titulo: 'Sin preguntas guardadas',
          mensaje: 'Este examen no contiene preguntas registradas en la base de datos.',
        });
        return;
      }

      this.examenIdActual.set(examen.id);
      this.nombreExamen.set(examen.nombre);
      this.preguntas.set(preguntas);
      this.vista.set('revision');
    } catch (err: any) {
      this.alertSvc.close();
      this.alertSvc.showError({
        titulo: 'Error al Cargar Examen',
        mensaje: err.message || 'No se pudieron recuperar las preguntas del examen.',
      });
    }
  }

  async guardarEnBaseDeDatos(): Promise<void> {
    const lista = this.preguntas();
    if (lista.length === 0) {
      this.alertSvc.showWarning({
        titulo: 'Sin preguntas',
        mensaje: 'No hay preguntas para guardar.',
      });
      return;
    }

    // Validación obligatoria: Cada pregunta debe tener al menos una alternativa marcada como correcta
    const sinMarcar = lista.filter((p) => !p.alternativas.some((a) => a.esCorrecta));
    if (sinMarcar.length > 0) {
      const nums = sinMarcar.map((p) => `#${p.numero}`).slice(0, 10).join(', ');
      const mas = sinMarcar.length > 10 ? ` y ${sinMarcar.length - 10} más...` : '';
      this.alertSvc.showWarning({
        titulo: 'Faltan respuestas por marcar',
        mensaje: `Hay ${sinMarcar.length} pregunta(s) sin alternativa correcta seleccionada (${nums}${mas}). Debes marcar manualmente la respuesta correcta de cada pregunta antes de guardar.`,
      });
      this.irAPregunta(sinMarcar[0].numero);
      return;
    }

    const nombre = this.nombreExamen().trim() || 'Examen Digitalizado';

    this.alertSvc.showLoading(
      'Guardando preguntas',
      `Guardando ${lista.length} preguntas en la colección 'bp_preguntas' de Firestore...`,
    );

    try {
      const res = await this.extractorSvc.guardarPreguntas(
        nombre,
        lista,
        this.examenIdActual() || undefined,
      );
      this.alertSvc.close();

      this.alertSvc.showInfo({
        titulo: 'Digitalización Completa',
        mensaje: `Se guardaron exitosamente ${res.guardadas} preguntas en la base de datos Firestore en la nube.`,
      });

      await this.cargarExamenes();
      this.vista.set('catalogo');
    } catch (err: any) {
      this.alertSvc.close();
      this.alertSvc.showError({
        titulo: 'Error al Guardar',
        mensaje: err.message || 'No se pudieron guardar las preguntas en Firestore.',
      });
    }
  }
}
