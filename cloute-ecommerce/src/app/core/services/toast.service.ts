import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  message: string;
  kind: 'success' | 'info' | 'error';
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;
  readonly toasts = signal<readonly Toast[]>([]);

  success(message: string): void {
    this.push(message, 'success');
  }

  info(message: string): void {
    this.push(message, 'info');
  }

  error(message: string): void {
    this.push(message, 'error');
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private push(message: string, kind: Toast['kind']): void {
    const id = ++this.nextId;
    this.toasts.update((list) => [...list.slice(-2), { id, message, kind }]);
    setTimeout(() => this.dismiss(id), 3500);
  }
}
