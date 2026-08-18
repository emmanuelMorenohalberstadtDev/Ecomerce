import { buildPaginationItems } from './pagination-items';

describe('buildPaginationItems', () => {
  it('returns the full range with no ellipsis when total <= 7', () => {
    expect(buildPaginationItems(1, 1)).toEqual([1]);
    expect(buildPaginationItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(buildPaginationItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(buildPaginationItems(7, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  describe('total = 8 (first case beyond the <=7 full-range rule)', () => {
    it('current=1: window starts at page 1, no leading ellipsis, trailing ellipsis before last', () => {
      expect(buildPaginationItems(1, 8)).toEqual([1, 2, 'ellipsis', 8]);
    });

    it('current=4: leading AND trailing ellipsis around the [3,4,5] window', () => {
      expect(buildPaginationItems(4, 8)).toEqual([1, 'ellipsis', 3, 4, 5, 'ellipsis', 8]);
    });

    it('current=8 (last page): leading ellipsis, no trailing ellipsis', () => {
      expect(buildPaginationItems(8, 8)).toEqual([1, 'ellipsis', 7, 8]);
    });
  });

  describe('edges', () => {
    it('current at the very first page of a large total', () => {
      expect(buildPaginationItems(1, 20)).toEqual([1, 2, 'ellipsis', 20]);
    });

    it('current at the very last page of a large total', () => {
      expect(buildPaginationItems(20, 20)).toEqual([1, 'ellipsis', 19, 20]);
    });

    it('current one page before the last — window touches the end, no trailing ellipsis', () => {
      expect(buildPaginationItems(19, 20)).toEqual([1, 'ellipsis', 18, 19, 20]);
    });

    it('current one page after the first — window touches the start, no leading ellipsis', () => {
      expect(buildPaginationItems(2, 20)).toEqual([1, 2, 3, 'ellipsis', 20]);
    });

    it('current dead center of a large total — both ellipses present', () => {
      expect(buildPaginationItems(10, 20)).toEqual([1, 'ellipsis', 9, 10, 11, 'ellipsis', 20]);
    });
  });
});
