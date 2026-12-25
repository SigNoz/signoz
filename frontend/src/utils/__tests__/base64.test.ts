import { decodeBase64, encodeBase64 } from '../base64';

describe('base64', () => {
	it('encodes UTF-8 text as standard padded base64', () => {
		expect(encodeBase64('é€😀>?')).toBe('w6nigqzwn5iAPj8=');
	});

	it.each([
		['standard', 'w6nigqzwn5iAPj8='],
		['unpadded', 'w6nigqzwn5iAPj8'],
		['with whitespace', ' w6ni gqzw\nn5iAPj8= '],
	])('decodes %s input', (_, value) => {
		expect(decodeBase64(value)).toBe('é€😀>?');
	});

	it('decodes the URL-safe alphabet', () => {
		expect(decodeBase64('Pj4-Pz8_')).toBe('>>>???');
	});

	it('throws on a truncated quantum', () => {
		expect(() => decodeBase64('YWJjZ')).toThrow(/./);
	});
});
