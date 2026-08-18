import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Component } from '@angular/core';
import { SearchBarComponent } from './search-bar.component';

@Component({
  standalone: true,
  imports: [SearchBarComponent],
  template: `
    <app-search-bar
      [initialValue]="initialValue"
      (searchChange)="changes.push($event)"
      (searchExplicit)="explicitCount = explicitCount + 1"
    />
  `,
})
class HostComponent {
  initialValue = '';
  changes: string[] = [];
  explicitCount = 0;
}

describe('SearchBarComponent', () => {
  function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-testid="search-input"]');
    return { fixture, input };
  }

  function typeInto(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('submitting the form (clicking Search) emits searchChange with the trimmed value and searchExplicit', () => {
    const { fixture, input } = setup();
    typeInto(input, '  boots  ');
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-testid="search-submit-button"]').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.changes).toEqual(['boots']);
    expect(fixture.componentInstance.explicitCount).toBe(1);
  });

  it('submitting with whitespace-only content behaves as empty (trimmed to "")', () => {
    const { fixture, input } = setup();
    typeInto(input, '   ');
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[data-testid="search-submit-button"]').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.changes).toEqual(['']);
  });

  it('Clear button only shows when there is content, clears the field, and emits "" + searchExplicit', () => {
    const { fixture, input } = setup();
    expect(fixture.nativeElement.querySelector('[data-testid="search-clear-button"]')).toBeNull();

    typeInto(input, 'boots');
    fixture.detectChanges();
    const clearBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="search-clear-button"]');
    expect(clearBtn).not.toBeNull();

    clearBtn.click();
    fixture.detectChanges();

    expect(input.value).toBe('');
    expect(fixture.componentInstance.changes).toEqual(['']);
    expect(fixture.componentInstance.explicitCount).toBe(1);
    expect(fixture.nativeElement.querySelector('[data-testid="search-clear-button"]')).toBeNull();
  });

  it('debounces type-ahead: typing the same final value twice within the window emits searchChange once, with no searchExplicit', fakeAsync(() => {
    const { fixture, input } = setup();
    typeInto(input, 'boo');
    tick(100);
    typeInto(input, 'boots');
    tick(100);
    typeInto(input, 'boots'); // same value re-typed before the debounce window closes
    tick(300);
    fixture.detectChanges();

    expect(fixture.componentInstance.changes).toEqual(['boots']);
    expect(fixture.componentInstance.explicitCount).toBe(0);
  }));

  it('debounced type-ahead does not emit before 300ms and does emit once the window elapses', fakeAsync(() => {
    const { fixture, input } = setup();
    typeInto(input, 'boots');

    tick(299);
    expect(fixture.componentInstance.changes).toEqual([]);

    tick(1);
    expect(fixture.componentInstance.changes).toEqual(['boots']);
  }));

  it('external initialValue changes (e.g. browser back/forward) sync the field without re-emitting', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.initialValue = 'from-url';
    fixture.detectChanges();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-testid="search-input"]');
    expect(input.value).toBe('from-url');
    expect(fixture.componentInstance.changes).toEqual([]);
  });
});
