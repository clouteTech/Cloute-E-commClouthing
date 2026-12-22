import { Injectable } from '@angular/core';

export interface Flash {
  title: string;
  text?: string;
}

/** Carries a success message to the list page that opens next. */
@Injectable({ providedIn: 'root' })
export class FlashService {
  private message: Flash | null = null;

  set(message: Flash): void {
    this.message = message;
  }

  take(): Flash | null {
    const message = this.message;
    this.message = null;
    return message;
  }
}
