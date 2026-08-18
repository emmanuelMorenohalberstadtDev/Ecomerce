import { CATALOG_ROUTES } from './catalog.routes';

describe('CATALOG_ROUTES', () => {
  it('has no canActivate/canMatch guard on any route (catalog reads require no auth)', () => {
    for (const route of CATALOG_ROUTES) {
      expect(route.canActivate).withContext(`route "${route.path}" canActivate`).toBeUndefined();
      expect(route.canMatch).withContext(`route "${route.path}" canMatch`).toBeUndefined();
      expect(route.canActivateChild).withContext(`route "${route.path}" canActivateChild`).toBeUndefined();
    }
  });

  it('defines exactly the list (\'\') and detail (\':id\') leaves', () => {
    expect(CATALOG_ROUTES.map((r) => r.path)).toEqual(['', ':id']);
  });
});
