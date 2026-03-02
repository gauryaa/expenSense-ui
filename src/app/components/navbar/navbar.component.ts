import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { CurrencyService, CurrencyOption } from '../../services/currency.service';
import { AuthService, User } from '../../services/auth.service';
import { ModalService } from '../../services/modal.service';
import { AddTransactionComponent } from '../add-transaction/add-transaction.component';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss']
})
export class NavbarComponent implements OnInit, OnDestroy {
  menuOpen = false;
  currencyDropdownOpen = false;
  userDropdownOpen = false;
  selectedCurrency: CurrencyOption | null = null;
  availableCurrencies: CurrencyOption[] = [];
  currentUser: User | null = null;
  imageLoadFailed = false;
  private destroy$ = new Subject<void>();

  private currencyService = inject(CurrencyService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private modalService = inject(ModalService);

  ngOnInit(): void {
    this.availableCurrencies = this.currencyService.getAvailableCurrencies();
    this.currencyService.getSelectedCurrency().subscribe(currency => {
      this.selectedCurrency = currency;
    });

    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        this.imageLoadFailed = false; // Reset on user change
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  toggleCurrencyDropdown(): void {
    this.currencyDropdownOpen = !this.currencyDropdownOpen;
  }

  closeCurrencyDropdown(): void {
    this.currencyDropdownOpen = false;
  }

  toggleUserDropdown(): void {
    this.userDropdownOpen = !this.userDropdownOpen;
  }

  closeUserDropdown(): void {
    this.userDropdownOpen = false;
  }

  selectCurrency(currencyCode: string): void {
    this.currencyService.setCurrency(currencyCode);
    this.closeCurrencyDropdown();
  }

  logout(): void {
    this.authService.signOut();
    this.router.navigate(['/login']);
    this.closeUserDropdown();
  }

  onImageLoadError(): void {
    this.imageLoadFailed = true;
  }

  openAddTransactionModal(): void {
    this.modalService.open(AddTransactionComponent);
    this.closeMenu();
  }
}
