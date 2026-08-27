import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ENVIRONMENT_INITIALIZER,
  type ApplicationConfig,
  inject,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { SessionBootstrapService } from './core/auth/session-bootstrap.service';
import { CartBootstrapService } from './core/cart/cart-bootstrap.service';
import { HTTP_INTERCEPTORS } from './core/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(withInterceptors(HTTP_INTERCEPTORS)),
    // ADR-0006: fires SessionBootstrapService.restoreSession() exactly once, synchronously,
    // when the environment injector is created — before the root component/router render.
    // ENVIRONMENT_INITIALIZER's factory contract is `() => void`; there is nothing for Angular
    // to await, so this structurally cannot block first paint (unlike provideAppInitializer,
    // rejected in the ADR for exactly this reason).
    {
      provide: ENVIRONMENT_INITIALIZER,
      useValue: () => inject(SessionBootstrapService).restoreSession(),
      multi: true,
    },
    // ADR-0007: CartBootstrapService.restoreCart() mirrors the same non-blocking bootstrap
    // shape, seeding CartStore (GET /carts/me) so the header badge and cart view never each
    // invent their own fetch trigger (ST-207).
    {
      provide: ENVIRONMENT_INITIALIZER,
      useValue: () => inject(CartBootstrapService).restoreCart(),
      multi: true,
    },
  ],
};
