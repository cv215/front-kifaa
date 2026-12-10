import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { SessionService } from './session.service';

/** Gardes d'interface uniquement : la sécurité réelle est appliquée par l'API. */
export const authGuard: CanActivateFn = () => {
  const s = inject(SessionService);
  const router = inject(Router);
  if (!s.isAuthenticated()) { return router.parseUrl('/login'); }
  if (s.mustChangePassword()) { return router.parseUrl('/change-password'); }
  return true;
};

export const userGuard: CanActivateFn = () => {
  const s = inject(SessionService);
  return s.isStaff() ? inject(Router).parseUrl('/admin') : true;
};

export const staffGuard: CanActivateFn = () => {
  const s = inject(SessionService);
  return s.isStaff() ? true : inject(Router).parseUrl('/app');
};

/**
 * Pages de la console : accessibles seulement avec l'une des permissions listées dans data.perms
 * (tâches confiées par le super administrateur). Sinon retour à l'accueil de la console.
 */
export const permGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const s = inject(SessionService);
  const perms = (route.data['perms'] as string[] | undefined) ?? [];
  const roles = (route.data['roles'] as string[] | undefined) ?? [];
  const byRole = roles.some(r => s.user()?.roles.includes(r) ?? false);
  return (perms.length === 0 && roles.length === 0) || byRole || perms.some(p => s.hasPermission(p)) ? true : inject(Router).parseUrl('/admin');
};

export const guestGuard: CanActivateFn = () => {
  const s = inject(SessionService);
  return s.isAuthenticated() ? inject(Router).parseUrl(s.isStaff() ? '/admin' : '/app') : true;
};
