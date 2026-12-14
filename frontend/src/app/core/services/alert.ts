import { Injectable, signal } from '@angular/core';
import { AlertModalType } from '../../shared/ui/alert-modal/alert-modal';

export interface AlertState {
  abierto: boolean;
  tipo: AlertModalType;
  titulo: string;
  mensaje: string;
  etiqueta?: string;
  subEtiqueta?: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

@Injectable({ providedIn: 'root' })
export class AlertService {
  readonly state = signal<AlertState>({
    abierto: false,
    tipo: 'info',
    titulo: '',
    mensaje: ''
  });

  show(config: Omit<AlertState, 'abierto'>) {
    this.state.set({ ...config, abierto: true });
  }

  showLoading(titulo = 'Procesando', mensaje = 'Por favor espera...') {
    this.show({
      tipo: 'loading',
      titulo,
      mensaje,
      etiqueta: 'Sistema',
      subEtiqueta: 'Operación',
      textoConfirmar: 'Cargando...'
    });
  }

  showConfirm(config: Omit<AlertState, 'abierto' | 'tipo'>) {
    this.show({
      ...config,
      tipo: 'confirm',
      etiqueta: config.etiqueta || 'Confirmación',
      subEtiqueta: config.subEtiqueta || 'Acción',
    });
  }

  showError(config: Omit<AlertState, 'abierto' | 'tipo'>) {
    this.show({
      ...config,
      tipo: 'error',
      etiqueta: config.etiqueta || 'Error',
      subEtiqueta: config.subEtiqueta || 'Sistema',
    });
  }

  showWarning(config: Omit<AlertState, 'abierto' | 'tipo'>) {
    this.show({
      ...config,
      tipo: 'warning',
      etiqueta: config.etiqueta || 'Advertencia',
      subEtiqueta: config.subEtiqueta || 'Alerta',
    });
  }

  showInfo(config: Omit<AlertState, 'abierto' | 'tipo'>) {
    this.show({
      ...config,
      tipo: 'info',
      etiqueta: config.etiqueta || 'Información',
      subEtiqueta: config.subEtiqueta || 'Sistema',
    });
  }

  close() {
    this.state.update(s => ({ ...s, abierto: false }));
  }
}
