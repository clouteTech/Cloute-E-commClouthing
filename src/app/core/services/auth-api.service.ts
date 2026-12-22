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

<<<<<<< HEAD
  /** Demo mode only: the mobile number has already passed the simulated OTP. */
  loginWithMobile(mobile: string): Promise<AuthSession> {
    return this.send(firstValueFrom(this.http.post<AuthSession>('/api/auth/otp-login', { mobile })));
  }

=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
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
<<<<<<< HEAD
    let session: AuthSession;
    try {
      session = await request;
=======
    try {
      return await request;
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.code : undefined;
      throw new AuthError(code ?? 'REJECTED', errorMessage(error));
    }
<<<<<<< HEAD
    // An outdated server can answer 200 with a different shape, which would look signed in and then drop out.
    if (!session?.token || !session.user?.id || !(session.expiresAt > Date.now())) {
      throw new AuthError('UNAVAILABLE', 'The server sent an invalid login reply. Stop all old servers and run "npm start" again.');
    }
    return session;
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  }
}
