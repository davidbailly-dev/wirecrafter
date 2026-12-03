import { describe, expect, it } from 'vitest';
import { DATE_PLACEHOLDER, parseDayDate } from './dayDate';

describe('parseDayDate', () => {
    it('reads a date in the DD/MM/YYYY format', () => {
        expect(parseDayDate('15/03/2026')).toEqual({ day: 15, month: 3, year: 2026 });
        expect(parseDayDate(' 01/12/1999 ')).toEqual({ day: 1, month: 12, year: 1999 });
    });

    it('rejects the placeholder and other formats', () => {
        expect(parseDayDate(DATE_PLACEHOLDER)).toBeNull();
        expect(parseDayDate('2026-03-15')).toBeNull();
        expect(parseDayDate('5/3/2026')).toBeNull();
        expect(parseDayDate('15/03/2026 10:30')).toBeNull();
    });

    it('rejects days that do not exist, leap years included', () => {
        expect(parseDayDate('31/04/2026')).toBeNull();
        expect(parseDayDate('00/01/2026')).toBeNull();
        expect(parseDayDate('12/13/2026')).toBeNull();
        expect(parseDayDate('29/02/2026')).toBeNull();
        expect(parseDayDate('29/02/2028')).toEqual({ day: 29, month: 2, year: 2028 });
    });
});
