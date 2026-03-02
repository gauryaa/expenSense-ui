import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ModalService {
  private isOpenSubject = new BehaviorSubject<boolean>(false);
  private modalComponentSubject = new BehaviorSubject<any>(null);

  isOpen$: Observable<boolean> = this.isOpenSubject.asObservable();
  modalComponent$: Observable<any> = this.modalComponentSubject.asObservable();

  open(component: any): void {
    this.modalComponentSubject.next(component);
    this.isOpenSubject.next(true);
  }

  close(): void {
    this.isOpenSubject.next(false);
    this.modalComponentSubject.next(null);
  }

  isOpen(): boolean {
    return this.isOpenSubject.value;
  }
}
