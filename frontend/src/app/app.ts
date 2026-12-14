import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AlertModalComponent } from './shared/ui/alert-modal/alert-modal';
import { AlertService } from './core/services/alert';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AlertModalComponent],
  templateUrl: './app.html',
})
export class App {
  readonly alertService = inject(AlertService);

  onConfirm(): void {
    const fn = this.alertService.state().onConfirm;
    if (fn) fn();
    this.alertService.close();
  }

  onCancel(): void {
    const fn = this.alertService.state().onCancel;
    if (fn) fn();
    this.alertService.close();
  }
}
