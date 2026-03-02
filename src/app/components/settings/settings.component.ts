import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CurrencyService, CurrencyOption } from '../../services/currency.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss']
})
export class SettingsComponent implements OnInit {
  availableCurrencies: CurrencyOption[] = [];
  selectedCurrency: CurrencyOption | null = null;
  saveMessage = '';
  errorMessage = '';

  private currencyService = inject(CurrencyService);

  ngOnInit(): void {
    this.initializeCurrency();
  }

  private initializeCurrency(): void {
    this.availableCurrencies = this.currencyService.getAvailableCurrencies();
    this.currencyService.getSelectedCurrency().subscribe(currency => {
      this.selectedCurrency = currency;
    });
  }

  // Currency
  selectCurrency(currencyCode: string): void {
    this.currencyService.setCurrency(currencyCode);
    this.saveMessage = 'Currency updated successfully!';
    setTimeout(() => {
      this.saveMessage = '';
    }, 3000);
  }
}

