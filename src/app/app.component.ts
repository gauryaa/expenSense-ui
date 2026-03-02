import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { AddTransactionComponent } from './components/add-transaction/add-transaction.component';
import { ModalService } from './services/modal.service';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, NavbarComponent, AddTransactionComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  title = 'ExpenSense';
  private modalService = inject(ModalService);
  private authService = inject(AuthService);
  
  isModalOpen$ = this.modalService.isOpen$;
  isAuthenticated$ = this.authService.isAuthenticated$;
}
