import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { ErrorRetryPanelComponent } from './error-retry-panel.component';

@Component({
  standalone: true,
  imports: [ErrorRetryPanelComponent],
  template: `
    <app-error-retry-panel
      [message]="message"
      [density]="density"
      [dismissible]="dismissible"
      (retry)="retryCount = retryCount + 1"
      (dismiss)="dismissCount = dismissCount + 1"
    />
  `,
})
class HostComponent {
  message = 'Something went wrong.';
  density: 'full' | 'inline' = 'full';
  dismissible = false;
  retryCount = 0;
  dismissCount = 0;
}

describe('ErrorRetryPanelComponent', () => {
  it('density="full" uses role="status" and aria-live="polite"', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.density = 'full';
    fixture.detectChanges();

    const container: HTMLElement = fixture.nativeElement.querySelector('[role]');
    expect(container.getAttribute('role')).toBe('status');
    expect(container.getAttribute('aria-live')).toBe('polite');
  });

  it('density="inline" uses role="alert" with no aria-live', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.density = 'inline';
    fixture.detectChanges();

    const container: HTMLElement = fixture.nativeElement.querySelector('[role]');
    expect(container.getAttribute('role')).toBe('alert');
    expect(container.hasAttribute('aria-live')).toBe(false);
  });

  it('dismissible=false hides the Dismiss control', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.dismissible = false;
    fixture.detectChanges();

    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    expect(buttons.some((b) => b.textContent?.includes('Dismiss'))).toBe(false);
  });

  it('dismissible=true shows the Dismiss control and emits dismiss on click', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.dismissible = true;
    fixture.detectChanges();

    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    const dismissButton = buttons.find((b) => b.textContent?.includes('Dismiss'));
    expect(dismissButton).toBeTruthy();

    dismissButton?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.dismissCount).toBe(1);
  });

  it('emits retry when the Retry button is clicked', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const retryButton: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    retryButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.retryCount).toBe(1);
  });
});
