import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ToastService } from '../services/toast.service';
import { PermissionService } from './permission.service';

/** Blocks an admin page the signed-in role may not open. Use after adminGuard. */
export const permissionGuard = (permission: string): CanActivateFn => (_route, state) => {
  const permissions = inject(PermissionService);
  if (permissions.can(permission)) return true;
  const router = inject(Router);
  const home = permissions.home();
  // Landing on the dashboard without access to it is not an error; just go to the first allowed page.
  if (state.url.split('?')[0] !== '/admin') inject(ToastService).error('You do not have permission to open that page.');
  return router.parseUrl(home);
};
