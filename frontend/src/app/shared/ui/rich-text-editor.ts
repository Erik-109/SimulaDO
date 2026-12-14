import {
  Component,
  effect,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { QuillEditorComponent } from 'ngx-quill';
import { comprimirImagen } from '../../core/utils/image-compressor';
import { AlertService } from '../../core/services/alert';

@Component({
  selector: 'app-rich-text-editor',
  imports: [QuillEditorComponent, FormsModule],
  templateUrl: './rich-text-editor.html',
  styleUrl: './rich-text-editor.css',
  encapsulation: ViewEncapsulation.None,
})
export class RichTextEditorComponent {
  private readonly alertSvc = inject(AlertService);

  readonly value = input<string>('');
  readonly valueChange = output<string>();
  readonly onImageUpload = input<((file: File) => Promise<string>) | null>(null);

  readonly containerRef = viewChild<ElementRef<HTMLElement>>('editorContainer');

  contenido = '';
  private quillInstance: any = null;

  // Estado del overlay de redimensión interactiva (Drag-to-resize)
  readonly selectedImage = signal<HTMLImageElement | null>(null);
  readonly overlayTop = signal<number>(0);
  readonly overlayLeft = signal<number>(0);
  readonly overlayWidth = signal<number>(0);
  readonly overlayHeight = signal<number>(0);

  readonly modules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      [{ color: [] }, { background: [] }],
      [{ list: 'ordered' }, { list: 'bullet' }],
      ['link', 'image', 'clean'],
    ],
  };

  private readonly sync = effect(() => {
    const v = this.value();
    if (v !== this.contenido) {
      this.contenido = v;
      if (this.selectedImage()) {
        setTimeout(() => this.updateOverlayPosition(), 50);
      }
    }
  });

  onEditorCreated(quill: any): void {
    this.quillInstance = quill;

    // Custom Image Handler: intercepta el botón de imagen de la barra de Quill
    const toolbar = quill.getModule('toolbar');
    if (toolbar) {
      toolbar.addHandler('image', () => {
        this.seleccionarYSubirImagen(quill);
      });
    }

    // Listener para seleccionar imagen al hacer clic dentro del editor
    quill.root.addEventListener('click', (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target && target.tagName === 'IMG') {
        this.selectedImage.set(target as HTMLImageElement);
        setTimeout(() => this.updateOverlayPosition(), 10);
      } else {
        this.selectedImage.set(null);
      }
    });

    // Actualizar posición del overlay si el usuario hace scroll dentro del editor
    quill.root.addEventListener('scroll', () => {
      if (this.selectedImage()) {
        this.updateOverlayPosition();
      }
    });
  }

  onChange(event: { html?: string | null }): void {
    this.valueChange.emit(event.html ?? '');
  }

  // Permite seleccionar imagen, comprimirla en el cliente y subirla a Storage
  private seleccionarYSubirImagen(quill: any): void {
    const inputEl = document.createElement('input');
    inputEl.type = 'file';
    inputEl.accept = 'image/*';
    inputEl.onchange = async () => {
      const file = inputEl.files?.[0];
      if (!file) return;

      this.alertSvc.showLoading(
        'Cargando imagen',
        'Optimizando imagen y subiendo a Firebase Storage...',
      );

      try {
        // 1. Compresión y optimización en cliente (downscaling + webp)
        const compressedFile = await comprimirImagen(file);

        let finalUrl = '';
        const uploadFn = this.onImageUpload();
        if (uploadFn) {
          try {
            // 2. Subida a Firebase Storage
            finalUrl = await uploadFn(compressedFile);
          } catch (uploadErr) {
            console.warn('Aviso: Falló la subida a Storage, usando Data URL local como respaldo:', uploadErr);
            finalUrl = await this.fileToDataUrl(compressedFile);
          }
        } else {
          // Fallback a Data URL
          finalUrl = await this.fileToDataUrl(compressedFile);
        }

        const range = quill.getSelection(true) || { index: quill.getLength() };
        quill.insertEmbed(range.index, 'image', finalUrl);
        quill.setSelection(range.index + 1);
        this.onChange({ html: quill.root.innerHTML });
        this.alertSvc.close();
      } catch (err: any) {
        this.alertSvc.close();
        this.alertSvc.showError({
          titulo: 'Error al cargar imagen',
          mensaje: err.message || 'Ocurrió un error inesperado al procesar la imagen.',
        });
        console.error('Error al procesar/subir imagen en el editor:', err);
      }
    };
    inputEl.click();
  }

  private fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (e) => reject(e);
      reader.readAsDataURL(file);
    });
  }

  // Actualiza la posición y dimensiones del marco visual de redimensión
  updateOverlayPosition(): void {
    const img = this.selectedImage();
    const container = this.containerRef()?.nativeElement;
    if (!img || !container) return;

    const imgRect = img.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    this.overlayTop.set(imgRect.top - containerRect.top);
    this.overlayLeft.set(imgRect.left - containerRect.left);
    this.overlayWidth.set(imgRect.width);
    this.overlayHeight.set(imgRect.height);
  }

  // Manejador de arrastre en las 4 esquinas (Drag-to-resize)
  startResize(event: MouseEvent, handle: 'nw' | 'ne' | 'sw' | 'se'): void {
    event.preventDefault();
    event.stopPropagation();
    const img = this.selectedImage();
    const container = this.containerRef()?.nativeElement;
    if (!img || !container) return;

    const startX = event.clientX;
    const startWidth = img.clientWidth;
    const startHeight = img.clientHeight;
    const ratio = startWidth / (startHeight || 1);
    const maxAllowedWidth = container.clientWidth - 24;

    const onMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - startX;
      let newWidth = startWidth;

      if (handle === 'se' || handle === 'ne') {
        newWidth = startWidth + dx;
      } else {
        newWidth = startWidth - dx;
      }

      newWidth = Math.max(80, Math.min(newWidth, maxAllowedWidth));
      const newHeight = Math.round(newWidth / ratio);

      img.style.width = `${newWidth}px`;
      img.style.height = `${newHeight}px`;
      img.setAttribute('width', String(newWidth));
      img.setAttribute('height', String(newHeight));

      this.updateOverlayPosition();
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (this.quillInstance) {
        this.onChange({ html: this.quillInstance.root.innerHTML });
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }

  // Preset rápido de porcentaje (25%, 50%, 75%, 100%)
  setSizePercent(pct: number): void {
    const img = this.selectedImage();
    if (!img) return;
    img.style.width = `${pct}%`;
    img.style.height = 'auto';
    img.removeAttribute('height');
    setTimeout(() => this.updateOverlayPosition(), 10);
    if (this.quillInstance) {
      this.onChange({ html: this.quillInstance.root.innerHTML });
    }
  }

  // Preset de alineación
  setAlignment(align: 'left' | 'center' | 'right'): void {
    const img = this.selectedImage();
    if (!img) return;
    img.style.display = 'block';
    if (align === 'left') {
      img.style.marginLeft = '0';
      img.style.marginRight = 'auto';
    } else if (align === 'center') {
      img.style.marginLeft = 'auto';
      img.style.marginRight = 'auto';
    } else if (align === 'right') {
      img.style.marginLeft = 'auto';
      img.style.marginRight = '0';
    }
    setTimeout(() => this.updateOverlayPosition(), 10);
    if (this.quillInstance) {
      this.onChange({ html: this.quillInstance.root.innerHTML });
    }
  }

  // Eliminar imagen seleccionada
  removeSelectedImage(): void {
    const img = this.selectedImage();
    if (!img) return;
    img.remove();
    this.selectedImage.set(null);
    if (this.quillInstance) {
      this.onChange({ html: this.quillInstance.root.innerHTML });
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const container = this.containerRef()?.nativeElement;
    if (container && !container.contains(event.target as Node)) {
      this.selectedImage.set(null);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.selectedImage.set(null);
  }
}
