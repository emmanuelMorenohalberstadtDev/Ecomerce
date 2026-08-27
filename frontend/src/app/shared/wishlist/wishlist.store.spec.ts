import { TestBed } from '@angular/core/testing';
import { WishlistStore } from './wishlist.store';

describe('WishlistStore', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => localStorage.clear());

  it('starts empty when nothing is stored', () => {
    const store = TestBed.inject(WishlistStore);
    expect(store.count()).toBe(0);
    expect(store.isSaved('p-1')).toBe(false);
  });

  it('toggle() saves a product, toggling it again removes it', () => {
    const store = TestBed.inject(WishlistStore);

    store.toggle('p-1');
    expect(store.isSaved('p-1')).toBe(true);
    expect(store.count()).toBe(1);

    store.toggle('p-1');
    expect(store.isSaved('p-1')).toBe(false);
    expect(store.count()).toBe(0);
  });

  it('persists across a fresh injection (localStorage-backed)', () => {
    TestBed.inject(WishlistStore).toggle('p-1');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const reloaded = TestBed.inject(WishlistStore);

    expect(reloaded.isSaved('p-1')).toBe(true);
  });

  it('ignores a corrupt stored value instead of throwing', () => {
    localStorage.setItem('halberstadt.wishlist.v1', 'not valid json{');

    expect(() => TestBed.inject(WishlistStore)).not.toThrow();
    expect(TestBed.inject(WishlistStore).count()).toBe(0);
  });
});
