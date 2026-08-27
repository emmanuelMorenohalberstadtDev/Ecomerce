import { TestBed } from '@angular/core/testing';
import { CartDrawerService } from './cart-drawer.service';

describe('CartDrawerService', () => {
  let service: CartDrawerService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(CartDrawerService);
  });

  it('starts closed', () => {
    expect(service.isOpen()).toBe(false);
  });

  it('open() sets isOpen to true', () => {
    service.open();
    expect(service.isOpen()).toBe(true);
  });

  it('close() sets isOpen back to false', () => {
    service.open();
    service.close();
    expect(service.isOpen()).toBe(false);
  });

  it('close() restores focus to whatever was focused when open() was called', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    service.open();
    // Simulate focus moving into the drawer itself while it's open.
    const closeButton = document.createElement('button');
    document.body.appendChild(closeButton);
    closeButton.focus();
    expect(document.activeElement).toBe(closeButton);

    service.close();
    expect(document.activeElement).toBe(trigger);

    trigger.remove();
    closeButton.remove();
  });

  it('close() is a no-op when already closed (does not steal focus)', () => {
    const other = document.createElement('button');
    document.body.appendChild(other);
    other.focus();

    service.close();
    expect(document.activeElement).toBe(other);

    other.remove();
  });
});
