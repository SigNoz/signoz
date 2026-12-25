import { parseTypedValues } from '../multi/typedValues';

describe('parseTypedValues', () => {
	it.each([
		['still a search without a comma', 'frontend', undefined],
		['still a search while a quote is open', '"a, b', undefined],
		['splits and trims', 'a, b ,c', ['a', 'b', 'c']],
		['drops empty parts', 'a,,', ['a']],
		['keeps a comma inside quotes', '"a, b", c', ['a, b', 'c']],
		['keeps the other quote inside a quoted value', `"it's, 'ok'", c`, undefined],
		['has nothing to add for a lone comma', ',', []],
	])('%s', (_name, text, expected) => {
		expect(parseTypedValues(text)).toStrictEqual(expected);
	});
});
