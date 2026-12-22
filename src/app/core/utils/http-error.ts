import { HttpErrorResponse } from '@angular/common/http';

/** The server's message for a failed request, or a plain fallback when it could not be reached. */
export function errorMessage(error: unknown): string {
  const message = error instanceof HttpErrorResponse ? error.error?.message : undefined;
  return typeof message === 'string' ? message : 'Could not reach the server. Check that it is running and try again.';
}
