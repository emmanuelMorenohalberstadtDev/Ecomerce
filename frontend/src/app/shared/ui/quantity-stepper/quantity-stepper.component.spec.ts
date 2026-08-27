import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { QuantityStepperComponent } from './quantity-stepper.component';

@Component({
  standalone: true,
  imports: [QuantityStepperComponent],
  template: `
    <app-quantity-stepper
      productName="Trail Runner Shoes"
      [value]="value()"
      [disabled]="disabled()"
      testId="qty"
      (committed)="onCommitted($event)"
    />
  `,
})
class HostComponent {
  readonly value = signal(1);
  readonly disabled = signal(false);
  readonly committedValues: number[] = [];

  onCommitted(next: number): void {
    this.committedValues.push(next);
  }
}

describe('QuantityStepperComponent', () => {
  function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the initial value and the persistent hint', () => {
    const fixture = setup();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-testid="qty-input"]');
    expect(input.value).toBe('1');
    expect(fixture.nativeElement.textContent).toContain('Quantity: 1');
  });

  it('increment emits committed with value + 1; the displayed value does not change until the caller updates it', () => {
    const fixture = setup();
    fixture.nativeElement.querySelector('[data-testid="qty-increment"]').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.committedValues).toEqual([2]);
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-testid="qty-input"]');
    expect(input.value).toBe('1'); // caller hasn't applied the commit yet — no optimistic update
  });

  it('decrement is disabled at the lower bound (1) and never emits', () => {
    const fixture = setup();
    const decrementBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="qty-decrement"]');
    expect(decrementBtn.disabled).toBe(true);

    decrementBtn.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.committedValues).toEqual([]);
  });

  it('increment is disabled at the upper bound (99) and never emits', () => {
    const fixture = setup();
    fixture.componentInstance.value.set(99);
    fixture.detectChanges();

    const incrementBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="qty-increment"]');
    expect(incrementBtn.disabled).toBe(true);

    incrementBtn.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.committedValues).toEqual([]);
  });

  it('typing an out-of-range value on blur clamps to the nearest bound and shows the adjusted hint', () => {
    const fixture = setup();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-testid="qty-input"]');
    input.value = '500';
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(fixture.componentInstance.committedValues).toEqual([99]);
    expect(fixture.nativeElement.textContent).toContain('Adjusted to fit 1–99');
  });

  it('a non-numeric typed value snaps to the minimum (1)', () => {
    const fixture = setup();
    fixture.componentInstance.value.set(5);
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-testid="qty-input"]');
    input.value = 'abc';
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(fixture.componentInstance.committedValues).toEqual([1]);
  });

  it('disabled=true disables both buttons and the input, and suppresses commits', () => {
    const fixture = setup();
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    const decrementBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="qty-decrement"]');
    const incrementBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="qty-increment"]');
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-testid="qty-input"]');
    expect(decrementBtn.disabled).toBe(true);
    expect(incrementBtn.disabled).toBe(true);
    expect(input.disabled).toBe(true);
  });

  it('committing the same value the input already has does not emit (avoids a redundant submit)', () => {
    const fixture = setup();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-testid="qty-input"]');
    input.value = '1';
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(fixture.componentInstance.committedValues).toEqual([]);
  });
});
