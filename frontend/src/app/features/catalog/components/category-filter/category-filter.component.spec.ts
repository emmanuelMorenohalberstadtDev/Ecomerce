import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { CategoryFilterComponent } from './category-filter.component';
import { makeCategory } from '../../../../testing/product-fixtures';
import type { Category } from '../../models/category.model';

@Component({
  standalone: true,
  imports: [CategoryFilterComponent],
  template: `
    <app-category-filter
      [categories]="categories"
      [selectedId]="selectedId"
      [degraded]="degraded"
      (categorySelected)="lastSelected = $event"
    />
  `,
})
class HostComponent {
  categories: readonly Category[] = [];
  selectedId: string | null = null;
  degraded = false;
  lastSelected: string | null | undefined;
}

describe('CategoryFilterComponent', () => {
  function setup(overrides: Partial<HostComponent> = {}) {
    const fixture = TestBed.createComponent(HostComponent);
    Object.assign(fixture.componentInstance, overrides);
    fixture.detectChanges();
    return fixture;
  }

  it('renders real <button>s inside nav[aria-label="Filter by category"], "All" first', () => {
    const fixture = setup({ categories: [makeCategory({ id: 'cat-a', name: 'Apparel' })] });
    const nav = fixture.nativeElement.querySelector('nav[aria-label="Filter by category"]');
    expect(nav).not.toBeNull();

    const buttons: HTMLButtonElement[] = Array.from(nav.querySelectorAll('button'));
    expect(buttons.length).toBe(2);
    expect(buttons[0].getAttribute('data-testid')).toBe('category-chip-all');
    expect(buttons[0].tagName).toBe('BUTTON');
    expect(buttons[1].getAttribute('data-testid')).toBe('category-chip-cat-a');
  });

  it('marks only the selected chip aria-pressed="true"', () => {
    const categories = [makeCategory({ id: 'cat-a', name: 'Apparel' }), makeCategory({ id: 'cat-b', name: 'Footwear' })];
    const fixture = setup({ categories, selectedId: 'cat-b' });

    expect(fixture.nativeElement.querySelector('[data-testid="category-chip-all"]').getAttribute('aria-pressed')).toBe('false');
    expect(fixture.nativeElement.querySelector('[data-testid="category-chip-cat-a"]').getAttribute('aria-pressed')).toBe('false');
    expect(fixture.nativeElement.querySelector('[data-testid="category-chip-cat-b"]').getAttribute('aria-pressed')).toBe('true');
  });

  it('the "All" chip is aria-pressed="true" when selectedId is null', () => {
    const fixture = setup({ categories: [makeCategory({ id: 'cat-a' })], selectedId: null });
    expect(fixture.nativeElement.querySelector('[data-testid="category-chip-all"]').getAttribute('aria-pressed')).toBe('true');
  });

  it('clicking a chip emits categorySelected with that category id', () => {
    const fixture = setup({ categories: [makeCategory({ id: 'cat-a', name: 'Apparel' })] });
    fixture.nativeElement.querySelector('[data-testid="category-chip-cat-a"]').click();
    expect(fixture.componentInstance.lastSelected).toBe('cat-a');
  });

  it('clicking "All" emits categorySelected(null)', () => {
    const fixture = setup({ categories: [makeCategory({ id: 'cat-a' })], selectedId: 'cat-a' });
    fixture.nativeElement.querySelector('[data-testid="category-chip-all"]').click();
    expect(fixture.componentInstance.lastSelected).toBeNull();
  });

  it('degraded=true shows the inline notice instead of the chip nav, and hides it otherwise', () => {
    const degraded = setup({ degraded: true, categories: [makeCategory()] });
    expect(degraded.nativeElement.querySelector('[data-testid="category-filter-degraded"]')).not.toBeNull();
    expect(degraded.nativeElement.querySelector('nav[aria-label="Filter by category"]')).toBeNull();

    const notDegraded = setup({ degraded: false, categories: [makeCategory()] });
    expect(notDegraded.nativeElement.querySelector('[data-testid="category-filter-degraded"]')).toBeNull();
    expect(notDegraded.nativeElement.querySelector('nav[aria-label="Filter by category"]')).not.toBeNull();
  });

  it('chips are keyboard operable (native <button>s respond to a synthesized click, the keyboard-equivalent activation)', () => {
    const fixture = setup({ categories: [makeCategory({ id: 'cat-a' })] });
    const chip: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="category-chip-cat-a"]');
    expect(chip.type).toBe('button');
    // A native <button> is focusable and Enter/Space-activatable by the UA by default — no
    // custom key handling was added, and none is needed; verify it is a real, focusable button.
    expect(chip.tabIndex).not.toBe(-1);
    chip.click();
    expect(fixture.componentInstance.lastSelected).toBe('cat-a');
  });
});
