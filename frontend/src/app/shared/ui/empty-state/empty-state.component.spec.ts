import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { EmptyStateComponent } from './empty-state.component';

@Component({
  standalone: true,
  imports: [EmptyStateComponent],
  template: `
    <app-empty-state
      title="No products yet"
      body="Check back soon."
      [actionLabel]="actionLabel"
      (action)="actionCount = actionCount + 1"
    />
  `,
})
class HostComponent {
  actionLabel: string | undefined = undefined;
  actionCount = 0;
}

describe('EmptyStateComponent', () => {
  it('always renders an <h2> and the body text', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const heading: HTMLElement = fixture.nativeElement.querySelector('h2');
    expect(heading.textContent).toContain('No products yet');
    expect(fixture.nativeElement.textContent).toContain('Check back soon.');
  });

  it('renders no action button when actionLabel is not provided', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('renders the action button when actionLabel is provided and emits action on click', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.actionLabel = 'Clear search';
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button).toBeTruthy();
    expect(button.textContent).toContain('Clear search');

    button.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.actionCount).toBe(1);
  });
});
