import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DashboardShell, type NavItem } from '../../shared/layout/dashboard-shell';

@Component({
  selector: 'app-docente-layout',
  imports: [RouterOutlet, DashboardShell],
  templateUrl: './docente-layout.html',
})
export class DocenteLayout {
  readonly nav: NavItem[] = [{ label: 'Mis exámenes', href: '/docente', exact: true }];
}
