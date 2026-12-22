import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
<<<<<<< HEAD
import { DEMO_MODE } from '../demo/demo-mode';
import { MobileVerificationService } from '../services/mobile-verification.service';
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

/** Allows signed-in users only. The token is re-validated by the server on every navigation. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.verify()) ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

<<<<<<< HEAD
/**
 * Checkout and order pages: signed-in customers, plus (demo mode) guests who have verified a mobile
 * number. The backend has no guest orders, so without demo mode a login is still required.
 */
export const checkoutGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const verification = inject(MobileVerificationService);
  if (!DEMO_MODE) return authGuard(route, state);
  const auth = inject(AuthService);
  if (auth.check() || verification.verifiedMobile()) return true;
  return router.createUrlTree(['/checkout/verify']);
};

=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
/** Administrators only. The API enforces the same rule; this keeps others out of the screens. */
export const adminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);
  if (!(await auth.verify())) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  if (auth.user()?.role === 'admin') return true;
  toast.error('Administrator access is required');
  return router.createUrlTree(['/']);
};

/** Keeps signed-in users away from the login and register pages. */
export const guestGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService).check() ? router.createUrlTree(['/']) : true;
};
