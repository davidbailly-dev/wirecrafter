import { describe, expect, it } from 'vitest';
import { DEFAULT_WHEEL_YEAR, formatWheelDate, parseWheelDate, toggleWheel, wheelParts, wheelsOf } from './dateWheels';

describe('wheelsOf', () => {
    it('accepts the allowed combinations, whatever the order', () => {
        expect(wheelsOf(['day'])).toBe('day');
        expect(wheelsOf(['year', 'month'])).toBe('monthYear');
        expect(wheelsOf(['month', 'day'])).toBe('dayMonth');
        expect(wheelsOf(['year', 'day', 'month'])).toBe('dayMonthYear');
    });

    it('rejects no wheel and day + year without the month', () => {
        expect(wheelsOf([])).toBeNull();
        expect(wheelsOf(['day', 'year'])).toBeNull();
    });
});

describe('toggleWheel', () => {
    it('shows or hides a wheel', () => {
        expect(toggleWheel('monthYear', 'day')).toBe('dayMonthYear');
        expect(toggleWheel('dayMonthYear', 'year')).toBe('dayMonth');
        expect(toggleWheel('monthYear', 'month')).toBe('year');
    });

    it('refuses to hide the last wheel or to leave day + year', () => {
        expect(toggleWheel('month', 'month')).toBeNull();
        expect(toggleWheel('dayMonthYear', 'month')).toBeNull();
        expect(toggleWheel('year', 'day')).toBeNull();
    });

    it('starts from no wheel for a mixed selection', () => {
        expect(toggleWheel(null, 'day')).toBe('day');
    });

    it('keeps the display order', () => {
        expect(wheelParts('dayMonthYear')).toEqual(['day', 'month', 'year']);
    });
});

describe('parseWheelDate', () => {
    it('reads a day, a month and a year', () => {
        expect(parseWheelDate('15 Mars 2026', 2000)).toEqual({ day: 15, month: 2, year: 2026 });
    });

    it('defaults the missing parts', () => {
        expect(parseWheelDate('Mars 2026', 2000)).toEqual({ day: 1, month: 2, year: 2026 });
        expect(parseWheelDate('', 2000)).toEqual({ day: 1, month: 0, year: 2000 });
    });

    it('keeps the day within the month', () => {
        expect(parseWheelDate('31 février 2024', 2000).day).toBe(29);
    });

    it('uses a fixed leap year when the label has none, so that 29 February stays valid', () => {
        expect(parseWheelDate('Mars').year).toBe(DEFAULT_WHEEL_YEAR);
        expect(parseWheelDate('29 février')).toEqual({ day: 29, month: 1, year: DEFAULT_WHEEL_YEAR });
    });
});

describe('formatWheelDate', () => {
    it('shows only the displayed wheels', () => {
        const date = { day: 15, month: 2, year: 2026 };
        expect(formatWheelDate(date, 'dayMonthYear')).toBe('15 Mars 2026');
        expect(formatWheelDate(date, 'dayMonth')).toBe('15 Mars');
        expect(formatWheelDate(date, 'year')).toBe('2026');
    });
});
