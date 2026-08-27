import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, ReplaySubject, Subject, defer, of, throwError } from 'rxjs';
import { catchError, concatMap, finalize, map, shareReplay, tap } from 'rxjs/operators';
import type { ApiError } from '../api/api-error.model';
import { asApiError } from '../api/api-error.model';
import { CartApiService } from './cart-api.service';
import type {
  CartLineViewModel,
  CartLoadStatus,
  CartMutationOutcome,
  CartResponse,
  Money,
} from './models/cart.model';

function toViewModel(response: CartResponse): readonly CartLineViewModel[] {
  return response.items.map((line) => ({
    productId: line.productId,
    productName: line.productName,
    unitPrice: line.unitPrice,
    quantity: line.quantity,
    unavailable: line.unavailable,
    lineTotal: line.lineTotal,
  }));
}

/**
 * ADR-0007: the **only** place cart state lives — one root-provided singleton read directly by
 * both the header badge and the `cart` feature's view, so the two structurally cannot drift (no
 * separate `CartBadgeStore`, no feature-route-provided store; see the ADR's Decision 1). Every
 * mutation method writes its own full-`CartResponse` success straight into state — never a
 * follow-up `GET` — because the contract guarantees a full cart on every response (Decision 2).
 *
 * Mutations are serialized through one internal `concatMap` queue (Decision 2) so at most one
 * cart-mutating call is ever in flight and responses land in request order. The queue's own
 * subscription is permanent (this is a root singleton with app lifetime) and independent of
 * whether a calling component stays subscribed to the `Observable` a method returns — unmounting
 * the caller (e.g. navigating away right after clicking "Add to cart") does not cancel the HTTP
 * call or the store's write of its result.
 *
 * 409/404/422 handling is centralized once here (Decision 4) rather than reinvented at each of the
 * five call sites; the 404-vs-empty-cart wire duality collapses inside `load()` so components never
 * see it (Decision 5).
 */
@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly api = inject(CartApiService);

  private readonly _items = signal<readonly CartLineViewModel[]>([]);
  private readonly _subtotal = signal<Money | null>(null);
  private readonly _status = signal<CartLoadStatus>('idle');
  private readonly _loadError = signal<ApiError | null>(null);

  readonly items = this._items.asReadonly();
  readonly subtotal = this._subtotal.asReadonly();
  readonly status = this._status.asReadonly();
  /**
   * Additive extension beyond ADR-0007's illustrative public-shape code block: `load()`'s
   * `() => void` contract (mirroring `SessionBootstrapService.restoreSession()`) gives a calling
   * component no way to read *what* failed, but `component-specs-cart.md` §5.3 requires the error
   * view to show "the mapped `ApiError.detail`" text, not a hardcoded string. Holds the most recent
   * genuine `load()` failure only (never set for a 404, which is not an error — Decision 5); reset
   * to `null` on every successful `load()`. Not a second state-holding store, not a bypass of
   * `CartStore`, not a cross-store `effect()` — purely an additional readonly signal on the same
   * store, so it doesn't conflict with the ADR's review-blocking checklist.
   */
  readonly loadError = this._loadError.asReadonly();

  /** Sum of `quantity` across lines — the badge's only read. Always derived, never cached
   * independently (ADR-0007 Context — "computed from the same server-returned quantities every
   * time, never incremented independently"). */
  readonly itemCount = computed(() => this._items().reduce((sum, line) => sum + line.quantity, 0));
  readonly isEmpty = computed(() => this._items().length === 0);

  /** Single-flight in-flight `load()` — a second concurrent call joins this one rather than
   * issuing a second `GET` (mirrors `AuthRefreshCoordinator`). */
  private loadInFlight$: Observable<void> | null = null;

  /** Bumped by `reset()` so a request already in flight at the moment of logout (a `load()` or a
   * queued mutation issued a moment before the shopper clicked "Log out") cannot write its
   * response into state after the reset — it would otherwise silently redisplay the previous
   * account's cart to whoever uses the tab next. Every async write checks its captured epoch
   * against the current one before applying. */
  private epoch = 0;

  /** Permanent queue for the four mutation methods (`concatMap`) — subscribed once, forever. */
  private readonly mutationQueue$ = new Subject<Observable<unknown>>();

  constructor() {
    this.mutationQueue$.pipe(concatMap((job$) => job$)).subscribe();
  }

  /** Fire-and-forget `GET /carts/me` — mirrors `SessionBootstrapService.restoreSession()`'s
   * `() => void` contract exactly (`CartBootstrapService` calls this). Never blocks first paint,
   * never surfaces its own failure to a caller that isn't watching `status()`. */
  load(): void {
    this.loadInternal$().subscribe({ error: () => undefined });
  }

  /** Clears cart state back to `idle`/empty and invalidates any in-flight request's ability to
   * write into state afterward — call on logout success so the next person to use the tab (a
   * different account, or a guest) never sees the previous account's cart before their own
   * `load()` resolves. Not itself a fetch: the caller decides separately whether to trigger a
   * fresh `load()` after (bootstrap/login already cover the cases where one is needed). */
  reset(): void {
    this.epoch++;
    this.loadInFlight$ = null;
    this._items.set([]);
    this._subtotal.set(null);
    this._status.set('idle');
    this._loadError.set(null);
  }

  addItem(productId: string, quantity: number): Observable<CartMutationOutcome> {
    const job$: Observable<CartMutationOutcome> = defer(() => {
      const requestEpoch = this.epoch;
      const priorQuantity = this._items().find((line) => line.productId === productId)?.quantity ?? 0;
      const requestedTotal = priorQuantity + quantity;
      return this.api.addItem({ productId, quantity }).pipe(
        tap((response) => this.applyResponseIfCurrent(requestEpoch, response)),
        map((response): CartMutationOutcome => {
          const newQuantity = response.items.find((line) => line.productId === productId)?.quantity;
          if (newQuantity !== undefined && newQuantity < requestedTotal) {
            return { kind: 'capped' };
          }
          return { kind: 'ok' };
        }),
        catchError((rawError: unknown) => this.mapMutationError(rawError, { onNotFound: null })),
      );
    });
    return this.enqueue(job$);
  }

  updateLineQuantity(productId: string, quantity: number): Observable<CartMutationOutcome> {
    const job$: Observable<CartMutationOutcome> = defer(() => {
      const requestEpoch = this.epoch;
      return this.api.updateLineQuantity(productId, quantity).pipe(
        tap((response) => this.applyResponseIfCurrent(requestEpoch, response)),
        map((): CartMutationOutcome => ({ kind: 'ok' })),
        catchError((rawError: unknown) =>
          this.mapMutationError(rawError, { onNotFound: { kind: 'lineGone' } }),
        ),
      );
    });
    return this.enqueue(job$);
  }

  removeLine(productId: string): Observable<CartMutationOutcome> {
    const job$: Observable<CartMutationOutcome> = defer(() => {
      const requestEpoch = this.epoch;
      return this.api.removeLine(productId).pipe(
        tap((response) => this.applyResponseIfCurrent(requestEpoch, response)),
        map((): CartMutationOutcome => ({ kind: 'ok' })),
        catchError((rawError: unknown) =>
          // ST-205 AC-4: a 404 here means "already gone" — not an error. Resolve identically to a
          // successful removal after reconciling canonical state.
          this.mapMutationError(rawError, { onNotFound: { kind: 'ok' } }),
        ),
      );
    });
    return this.enqueue(job$);
  }

  /** Shared 409/404/422/network mapping for the four mutation methods (ADR-0007 decision 4).
   * `onNotFound: null` means "404 is not expected/handled specially for this call" (only `addItem`
   * has no 404 branch — it never targets an existing line). The reconciling reload this triggers on
   * 409/404 is itself epoch-guarded (`reload$` → `loadInternal$`), so it never overwrites state that
   * was `reset()` while the original mutation was still in flight. */
  private mapMutationError(
    rawError: unknown,
    options: { onNotFound: CartMutationOutcome | null },
  ): Observable<CartMutationOutcome> {
    const error = asApiError(rawError);

    if (error.status === 409) {
      return this.reload$().pipe(map((): CartMutationOutcome => ({ kind: 'conflict' })));
    }
    if (error.status === 404 && options.onNotFound) {
      const outcome = options.onNotFound;
      return this.reload$().pipe(map(() => outcome));
    }
    if (error.status === 422) {
      return of<CartMutationOutcome>({ kind: 'unavailable' });
    }
    return of<CartMutationOutcome>({ kind: 'error', error });
  }

  /** Reconciling reload used from inside mutation error handling — swallows its own failure
   * (the mutation's outcome is already decided; a reload that also fails just means canonical
   * state stays whatever it last was, which is still better than nothing). */
  private reload$(): Observable<void> {
    return this.loadInternal$().pipe(catchError(() => of(undefined)));
  }

  private loadInternal$(): Observable<void> {
    if (this.loadInFlight$) {
      return this.loadInFlight$;
    }

    const requestEpoch = this.epoch;
    this._status.set('loading');
    const shared$ = this.api.getMyCart().pipe(
      tap((response) => this.applyResponseIfCurrent(requestEpoch, response)),
      map(() => undefined),
      catchError((rawError: unknown) => {
        const error = asApiError(rawError);
        if (error.status === 404) {
          this.applyEmptyIfCurrent(requestEpoch);
          return of(undefined);
        }
        if (error.status === 409) {
          // The merge's own save lost a lock race independently of this GET — asking again
          // resolves it (ADR-0007 decision 4).
          return this.api.getMyCart().pipe(
            tap((response) => this.applyResponseIfCurrent(requestEpoch, response)),
            map(() => undefined),
            catchError((retryRawError: unknown) => {
              const retryError = asApiError(retryRawError);
              if (retryError.status === 404) {
                this.applyEmptyIfCurrent(requestEpoch);
                return of(undefined);
              }
              if (requestEpoch === this.epoch) {
                this._status.set('error');
                this._loadError.set(retryError);
              }
              return throwError(() => retryError);
            }),
          );
        }
        if (requestEpoch === this.epoch) {
          this._status.set('error');
          this._loadError.set(error);
        }
        return throwError(() => error);
      }),
      finalize(() => {
        if (requestEpoch === this.epoch) {
          this.loadInFlight$ = null;
        }
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );

    this.loadInFlight$ = shared$;
    return shared$;
  }

  private applyResponseIfCurrent(requestEpoch: number, response: CartResponse): void {
    if (requestEpoch !== this.epoch) {
      return;
    }
    this.applyResponse(response);
  }

  private applyEmptyIfCurrent(requestEpoch: number): void {
    if (requestEpoch !== this.epoch) {
      return;
    }
    this.applyEmpty();
  }

  private applyResponse(response: CartResponse): void {
    this._items.set(toViewModel(response));
    this._subtotal.set(response.subtotal ?? null);
    this._status.set('loaded');
    this._loadError.set(null);
  }

  private applyEmpty(): void {
    this._items.set([]);
    this._subtotal.set(null);
    this._status.set('loaded');
    this._loadError.set(null);
  }

  /** Pushes a mutation job onto the permanent queue and returns an `Observable` that resolves with
   * that job's own outcome — multicast via `ReplaySubject` so the queue's own subscription (which
   * always runs the HTTP call and writes the result into state) is entirely independent of whether
   * the caller stays subscribed (ADR-0007 decision 2). `job$` is expected to already have mapped
   * any failure into a `CartMutationOutcome` value (never actually throws) — the defensive
   * `catchError` below only exists to guarantee the permanent queue subscription itself can never
   * die from an unexpected error. */
  private enqueue(job$: Observable<CartMutationOutcome>): Observable<CartMutationOutcome> {
    const result$ = new ReplaySubject<CartMutationOutcome>(1);
    const wrapped$ = job$.pipe(
      tap((outcome) => result$.next(outcome)),
      catchError((rawError: unknown) => {
        result$.next({ kind: 'error', error: asApiError(rawError) });
        return EMPTY;
      }),
      finalize(() => result$.complete()),
    );
    this.mutationQueue$.next(wrapped$);
    return result$.asObservable();
  }
}
