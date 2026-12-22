import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Adds the session token to our own API calls, and signs out if the server no longer accepts it. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/')) return next(request);
  const auth = inject(AuthService);
  const token = auth.token();
  const signed = token && !request.headers.has('Authorization') ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
  return next(signed).pipe(
    catchError((error: HttpErrorResponse) => {
      // Only if it was the current session that was refused, not one already replaced.
      if (error.status === 401 && error.error?.code === 'UNAUTHENTICATED' && token && token === auth.token()) auth.expire();
      return throwError(() => error);
    }),
  );
};
