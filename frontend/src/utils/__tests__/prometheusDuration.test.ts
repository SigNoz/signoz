import { prometheusDurationToMs } from '../prometheusDuration';

describe('prometheusDurationToMs', () => {
	it('accepts only zero without a unit', () => {
		expect(prometheusDurationToMs('0')).toBe(0);
		expect(prometheusDurationToMs('1')).toBeNull();
		expect(prometheusDurationToMs('')).toBeNull();
	});

	it('checks the combined duration against the Go duration limit', () => {
		expect(prometheusDurationToMs('9223372036s854ms')).toBe(9_223_372_036_854);
		expect(prometheusDurationToMs('9223372036s855ms')).toBeNull();
		expect(prometheusDurationToMs('293y')).toBeNull();
	});
});
