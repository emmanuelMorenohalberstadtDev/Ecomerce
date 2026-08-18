import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { PaginationComponent } from './pagination.component';

@Component({
  standalone: true,
  imports: [PaginationComponent],
  template: `
    <app-pagination
      [currentPage]="currentPage"
      [totalPages]="totalPages"
      (pageChange)="lastEmitted = $event"
    />
  `,
})
class HostComponent {
  currentPage = 1;
  totalPages = 5;
  lastEmitted: number | undefined;
}

describe('PaginationComponent', () => {
  function setup(currentPage: number, totalPages: number) {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.currentPage = currentPage;
    fixture.componentInstance.totalPages = totalPages;
    fixture.detectChanges();
    return fixture;
  }

  it('renders a nav[aria-label="Product pages"]', () => {
    const fixture = setup(1, 5);
    expect(fixture.nativeElement.querySelector('nav[aria-label="Product pages"]')).not.toBeNull();
  });

  it('disables Previous on the first page and Next on the last page, both remain labeled', () => {
    const first = setup(1, 5);
    const prevFirst: HTMLButtonElement = first.nativeElement.querySelector('[data-testid="pagination-prev"]');
    const nextFirst: HTMLButtonElement = first.nativeElement.querySelector('[data-testid="pagination-next"]');
    expect(prevFirst.disabled).toBe(true);
    expect(prevFirst.textContent).toContain('Previous');
    expect(nextFirst.disabled).toBe(false);

    const last = setup(5, 5);
    const prevLast: HTMLButtonElement = last.nativeElement.querySelector('[data-testid="pagination-prev"]');
    const nextLast: HTMLButtonElement = last.nativeElement.querySelector('[data-testid="pagination-next"]');
    expect(nextLast.disabled).toBe(true);
    expect(nextLast.textContent).toContain('Next');
    expect(prevLast.disabled).toBe(false);
  });

  it('marks the current page button with aria-current="page"', () => {
    const fixture = setup(3, 5);
    const currentBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="pagination-page-3"]');
    expect(currentBtn.getAttribute('aria-current')).toBe('page');
    const otherBtn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="pagination-page-2"]');
    expect(otherBtn.getAttribute('aria-current')).toBeNull();
  });

  it('emits pageChange with the target 1-indexed page when Next is clicked', () => {
    const fixture = setup(2, 5);
    fixture.nativeElement.querySelector('[data-testid="pagination-next"]').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.lastEmitted).toBe(3);
  });

  it('emits pageChange with the target page when Previous is clicked', () => {
    const fixture = setup(3, 5);
    fixture.nativeElement.querySelector('[data-testid="pagination-prev"]').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.lastEmitted).toBe(2);
  });

  it('emits pageChange with the exact page number when a numbered page button is clicked', () => {
    const fixture = setup(1, 5);
    fixture.nativeElement.querySelector('[data-testid="pagination-page-4"]').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.lastEmitted).toBe(4);
  });

  it('does not emit when clicking the already-current page', () => {
    const fixture = setup(2, 5);
    fixture.nativeElement.querySelector('[data-testid="pagination-page-2"]').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.lastEmitted).toBeUndefined();
  });
});
