import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-modal',
  templateUrl: './modal.html',
})
export class ModalComponent {
  readonly abierto = input<boolean>(false);
  readonly titulo = input<string>('');
  readonly tamano = input<'2xl' | '3xl' | '4xl' | '5xl'>('2xl');
  readonly cerrar = output<void>();
}
