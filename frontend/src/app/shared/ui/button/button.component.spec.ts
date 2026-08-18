import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { ButtonComponent } from './button.component';

@Component({
  standalone: true,
  imports: [ButtonComponent],
  template: `<app-button [loading]="loading" testId="my-button">Save changes</app-button>`,
})
class HostComponent {
  loading = false;
}

describe('ButtonComponent', () => {
  it('loading=true disables the button, sets aria-busy, shows a spinner, and keeps the label text visible', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.loading = true;
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(button.textContent).toContain('Save changes');
  });

  it('loading=false leaves the button enabled, no aria-busy, no spinner, label still rendered', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.loading = false;
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-busy')).toBeNull();
    expect(button.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(button.textContent).toContain('Save changes');
  });
});
