import { describe, expect, it } from 'vitest';
import { parseMonthYear, shiftMonth } from './monthYear';

describe('parseMonthYear', () => {
    it('reads a full month name and a year', () => {
        expect(parseMonthYear('Mars 2026')).toEqual({ month: 2, year: '2026' });
    });

    it('ignores case and accents, and accepts abbreviations', () => {
        expect(parseMonthYear('FÉVRIER 2025')).toEqual({ month: 1, year: '2025' });
        expect(parseMonthYear('sept. 2024')).toEqual({ month: 8, year: '2024' });
        expect(parseMonthYear('juil 2023')).toEqual({ month: 6, year: '2023' });
    });

    it('handles a missing month or year', () => {
        expect(parseMonthYear('2026')).toEqual({ month: null, year: '2026' });
        expect(parseMonthYear('Mai')).toEqual({ month: 4, year: null });
    });
});

describe('shiftMonth', () => {
    it('loops around the year', () => {
        expect(shiftMonth(11, 1)).toBe(0);
        expect(shiftMonth(0, -2)).toBe(10);
        expect(shiftMonth(5, 0)).toBe(5);
    });
});
