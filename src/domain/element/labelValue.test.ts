import { describe, expect, it } from 'vitest';
import { parseLabelValue } from './labelValue';

describe('parseLabelValue', () => {
    it('splits a label and a value on the first pipe, trimmed', () => {
        expect(parseLabelValue(' Courses |  120,00 € ')).toEqual({ label: 'Courses', value: '120,00 €' });
    });

    it('keeps the following pipes in the value', () => {
        expect(parseLabelValue('Total | 10 € | 20 €')).toEqual({ label: 'Total', value: '10 € | 20 €' });
    });

    it('has no value without a pipe, or with nothing after it', () => {
        expect(parseLabelValue('Courses')).toEqual({ label: 'Courses' });
        expect(parseLabelValue('Courses | ')).toEqual({ label: 'Courses' });
    });
});
