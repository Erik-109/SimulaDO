import { Component, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';

export type AlertModalType = 'warning' | 'error' | 'info' | 'confirm' | 'loading';

@Component({
  selector: 'app-alert-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './alert-modal.html',
})
export class AlertModalComponent {
  readonly abierto = input<boolean>(false);
  readonly tipo = input<AlertModalType>('info');
  
  readonly titulo = input<string>('');
  readonly mensaje = input<string>('');
  
  readonly etiqueta = input<string>('Alerta');
  readonly subEtiqueta = input<string>('Sistema');
  
  readonly textoConfirmar = input<string>('Confirmar');
  readonly textoCancelar = input<string>('Cancelar');
  
  readonly cerrar = output<void>();
  readonly confirmar = output<void>();
  readonly cancelar = output<void>();

  onCerrar(): void {
    this.cerrar.emit();
  }

  onConfirmar(): void {
    this.confirmar.emit();
  }

  onCancelar(): void {
    this.cancelar.emit();
  }

  readonly iconName = computed(() => {
    switch (this.tipo()) {
      case 'warning': return 'warning';
      case 'error': return 'error';
      case 'info': return 'info';
      case 'confirm': return 'check_circle';
      case 'loading': return 'hourglass_empty';
      default: return 'info';
    }
  });

  readonly confirmIconName = computed(() => {
    switch (this.tipo()) {
      case 'warning': return 'send';
      case 'error': return 'refresh';
      case 'info': return 'check';
      case 'confirm': return 'verified';
      case 'loading': return 'hourglass_empty';
      default: return 'check';
    }
  });

  readonly tagClasses = computed(() => {
    switch (this.tipo()) {
      case 'warning': return 'bg-amber-100 text-amber-700';
      case 'error': return 'bg-red-100 text-red-700';
      case 'info': return 'bg-blue-100 text-blue-700';
      case 'confirm': return 'bg-emerald-100 text-emerald-700';
      case 'loading': return 'bg-slate-100 text-slate-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  });

  readonly iconContainerClasses = computed(() => {
    switch (this.tipo()) {
      case 'warning': return 'bg-amber-50 text-amber-600 border-amber-200';
      case 'error': return 'bg-red-50 text-red-600 border-red-200';
      case 'info': return 'bg-blue-50 text-blue-600 border-blue-200';
      case 'confirm': return 'bg-emerald-50 text-emerald-600 border-emerald-200';
      case 'loading': return 'bg-slate-50 text-slate-600 border-slate-200';
      default: return 'bg-slate-50 text-slate-600 border-slate-200';
    }
  });

  readonly confirmBtnClasses = computed(() => {
    switch (this.tipo()) {
      case 'warning': return 'bg-amber-500 hover:bg-amber-600 text-white';
      case 'error': return 'bg-red-500 hover:bg-red-600 text-white';
      case 'info': return 'bg-blue-600 hover:bg-blue-700 text-white';
      case 'confirm': return 'bg-emerald-600 hover:bg-emerald-700 text-white';
      case 'loading': return 'bg-slate-600 hover:bg-slate-700 text-white';
      default: return 'bg-blue-600 hover:bg-blue-700 text-white';
    }
  });
}
