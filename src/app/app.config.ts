import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
<<<<<<< HEAD
import { demoApiInterceptor } from './core/demo/demo-api.interceptor';
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { authInterceptor } from './core/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
<<<<<<< HEAD
    provideHttpClient(withInterceptors([authInterceptor, demoApiInterceptor])),
=======
    provideHttpClient(withInterceptors([authInterceptor])),
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
  ],
};
