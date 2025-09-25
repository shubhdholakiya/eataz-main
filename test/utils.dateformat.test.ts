import { formatDate, formatTimestamp, safeDate } from '@/lib/utils';

describe('date formatting helpers', () => {
  it('returns an em dash for blank date values', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
    expect(formatDate('')).toBe('—');
  });

  it('returns an em dash for invalid timestamps', () => {
    expect(formatTimestamp('not-a-real-date')).toBe('—');
  });

  it('formats valid dates without falling back', () => {
    const formattedDate = formatDate('2025-01-01T00:00:00Z');
    expect(formattedDate).toBeTruthy();
    expect(formattedDate).not.toBe('—');

    const formattedTimestamp = formatTimestamp(new Date('2025-01-01T15:30:00Z'));
    expect(formattedTimestamp).toBeTruthy();
    expect(formattedTimestamp).not.toBe('—');
  });

  it('identifies safe Date instances', () => {
    expect(safeDate(new Date())).toBe(true);
    expect(safeDate(new Date('invalid'))).toBe(false);
    expect(safeDate(null)).toBe(false);
  });
});
