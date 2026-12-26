import { validateQuery } from '../queryValidationUtils';

describe('validateQuery', () => {
	it.each([
		"pattern('a <*>')",
		"pattern ('a <*>', 'it\\'s <*>')",
		"service.name = 'api' AND pattern('a <*>')",
	])('accepts the pattern filter %s', (query) => {
		expect(validateQuery(query)).toStrictEqual({
			isValid: true,
			message: 'Query is valid!',
			errors: [],
		});
	});
});
