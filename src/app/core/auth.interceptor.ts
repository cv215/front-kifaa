import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { SessionService } from './session.service';

/** Ajoute le jeton Bearer ; en cas de 401, tente un seul rafraîchissement puis rejoue la requête. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const isAuthCall = req.url.includes('/auth/login') || req.url.includes('/auth/refresh') || req.url.includes('/auth/register')
    || req.url.includes('/auth/device/verify') || req.url.includes('/auth/password/');
  const withToken = session.token && !isAuthCall
    ? req.clone({ setHeaders: { Authorization: `Bearer ${session.token}` } })
    : req;

  return next(withToken).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && !isAuthCall && session.token) {
        return session.refresh().pipe(
          switchMap(() => next(req.clone({ setHeaders: { Authorization: `Bearer ${session.token}` } }))),
          catchError(e => {
            session.clear();
            router.navigateByUrl('/login');
            return throwError(() => e);
          })
        );
      }
      if (err instanceof HttpErrorResponse && err.status === 403 && err.error?.code === 'PASSWORD_CHANGE_REQUIRED') {
        router.navigateByUrl('/change-password');
      }
      return throwError(() => err);
    })
  );
};
