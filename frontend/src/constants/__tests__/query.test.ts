import { QueryParams } from 'constants/query';

describe('QueryParams', () => {
	it('has no two entries with the same value', () => {
		const names = Object.values(QueryParams);
		const duplicates = names.filter((name, i) => names.indexOf(name) !== i);

		expect(duplicates).toStrictEqual([]);
	});
});
