import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface CurrencyOption {
  code: string;
  name: string;
  symbol: string;
}

@Injectable({
  providedIn: 'root'
})
export class CurrencyService {
  private readonly STORAGE_KEY = 'app_currency';
  private readonly DEFAULT_CURRENCY = 'USD';

  private availableCurrencies: CurrencyOption[] = [
    { code: 'USD', name: 'US Dollar', symbol: '$' },
    { code: 'EUR', name: 'Euro', symbol: '€' },
    { code: 'GBP', name: 'British Pound', symbol: '£' },
    { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
    { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
    { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
    { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
    { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
    { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
    { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
    { code: 'SAR', name: 'Saudi Riyal', symbol: 'ر.س' },
    { code: 'MXN', name: 'Mexican Peso', symbol: '$' },
    { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
    { code: 'ZAR', name: 'South African Rand', symbol: 'R' }
  ];

  private selectedCurrency = new BehaviorSubject<CurrencyOption>(this.loadCurrency());

  constructor() {}

  /**
   * Get the observable stream of selected currency
   */
  getSelectedCurrency(): Observable<CurrencyOption> {
    return this.selectedCurrency.asObservable();
  }

  /**
   * Get the current currency synchronously
   */
  getCurrentCurrency(): CurrencyOption {
    return this.selectedCurrency.value;
  }

  /**
   * Set the selected currency
   */
  setCurrency(currencyCode: string): void {
    const currency = this.availableCurrencies.find(c => c.code === currencyCode);
    if (currency) {
      this.selectedCurrency.next(currency);
      this.saveCurrency(currency);
    }
  }

  /**
   * Get all available currencies
   */
  getAvailableCurrencies(): CurrencyOption[] {
    return [...this.availableCurrencies];
  }

  /**
   * Get currency code from selected currency
   */
  getCurrencyCode(): string {
    return this.selectedCurrency.value.code;
  }

  /**
   * Load currency from localStorage or use default
   */
  private loadCurrency(): CurrencyOption {
    const stored = localStorage.getItem(this.STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return this.getDefaultCurrency();
      }
    }
    return this.getDefaultCurrency();
  }

  /**
   * Save currency to localStorage
   */
  private saveCurrency(currency: CurrencyOption): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(currency));
  }

  /**
   * Get default currency
   */
  private getDefaultCurrency(): CurrencyOption {
    return this.availableCurrencies.find(c => c.code === this.DEFAULT_CURRENCY) || this.availableCurrencies[0];
  }
}
