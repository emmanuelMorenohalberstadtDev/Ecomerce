import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { FieldComponent } from './field.component';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, FieldComponent],
  template: `
    <app-field
      id="email"
      label="Email"
      [control]="control"
      [forceShow]="forceShow"
      [hint]="hint"
      errorMessage="Enter a valid email address."
    />
  `,
})
class HostComponent {
  control = new FormControl('', { nonNullable: true, validators: [Validators.required] });
  forceShow = false;
  hint: string | undefined = undefined;
}

describe('FieldComponent', () => {
  /** Applies overrides to the host BEFORE the first `detectChanges()` — mutating a
   * property-bound input between two separate `detectChanges()` calls trips Angular's dev-mode
   * NG0100 no-changes check here, so every test drives the component to its target state in a
   * single detection pass. */
  function setup(overrides: Partial<Pick<HostComponent, 'forceShow' | 'hint'>> = {}) {
    const fixture = TestBed.createComponent(HostComponent);
    Object.assign(fixture.componentInstance, overrides);
    fixture.detectChanges();
    return fixture;
  }

  it('shows no error when the control is pristine, untouched, and invalid', () => {
    const fixture = setup();
    expect(fixture.componentInstance.control.invalid).toBe(true);
    expect(fixture.componentInstance.control.touched).toBe(false);

    const errorEl = fixture.nativeElement.querySelector('[role="alert"]');
    expect(errorEl).toBeNull();
  });

  it('shows the error once the control is touched and invalid', () => {
    const fixture = setup();
    fixture.componentInstance.control.markAsTouched();
    fixture.detectChanges();

    const errorEl: HTMLElement = fixture.nativeElement.querySelector('[role="alert"]');
    expect(errorEl).not.toBeNull();
    expect(errorEl.textContent).toContain('Enter a valid email address.');
  });

  it('forceShow=true shows the error even while untouched', () => {
    const fixture = setup({ forceShow: true });

    expect(fixture.componentInstance.control.touched).toBe(false);
    const errorEl = fixture.nativeElement.querySelector('[role="alert"]');
    expect(errorEl).not.toBeNull();
  });

  it('aria-describedby points at the error id when showing an error', () => {
    const fixture = setup({ forceShow: true });

    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    expect(input.getAttribute('aria-describedby')).toBe('email-error');
  });

  it('aria-describedby points at the hint id when a hint is provided and no error is showing', () => {
    const fixture = setup({ hint: 'We will never share your email.' });

    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    expect(input.getAttribute('aria-describedby')).toBe('email-hint');
    expect(fixture.nativeElement.textContent).toContain('We will never share your email.');
  });

  it('aria-describedby is null when there is neither an error nor a hint', () => {
    const fixture = setup();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    expect(input.getAttribute('aria-describedby')).toBeNull();
  });
});
