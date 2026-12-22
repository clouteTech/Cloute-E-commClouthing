import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthError, AuthSession, AuthUser, Credentials, Registration } from '../models/auth.model';
import { errorMessage } from '../utils/http-error';

/** Calls to the authentication API. Passwords are checked and stored (hashed) only on the server. */
@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  register(input: Registration): Promise<AuthSession> {
    return this.send(firstValueFrom(this.http.post<AuthSession>('/api/auth/register', input)));
  }

  login(credentials: Credentials): Promise<AuthSession> {
    return this.send(firstValueFrom(this.http.post<AuthSession>('/api/auth/login', credentials)));
  }

  me(): Promise<{ user: AuthUser; expiresAt: number }> {
    return firstValueFrom(this.http.get<{ user: AuthUser; expiresAt: number }>('/api/auth/me'));
  }

  /** The token is passed in because local state is already cleared by the time this is sent. */
  logout(token: string): Promise<unknown> {
    return firstValueFrom(this.http.post('/api/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } }));
  }

  updateProfile(changes: Partial<AuthUser>): Promise<{ user: AuthUser }> {
    return firstValueFrom(this.http.patch<{ user: AuthUser }>('/api/account/profile', changes));
  }

  private async send(request: Promise<AuthSession>): Promise<AuthSession> {
    try {
      return await request;
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.code : undefined;
      throw new AuthError(code ?? 'REJECTED', errorMessage(error));
    }
  }
}
