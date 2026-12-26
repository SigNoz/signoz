// jsonc-parser types these as `const enum`, which `isolatedModules` cannot read.

export const Token = {
	OpenBrace: 1,
	CloseBrace: 2,
	OpenBracket: 3,
	CloseBracket: 4,
	Comma: 5,
	Colon: 6,
	Null: 7,
	True: 8,
	False: 9,
	String: 10,
	Number: 11,
	LineComment: 12,
	BlockComment: 13,
	LineBreak: 14,
	Whitespace: 15,
	Unknown: 16,
	EOF: 17,
} as const;

export const SCAN_ERRORS: Record<number, string> = {
	1: 'Unexpected end of comment.',
	2: 'Unexpected end of string.',
	3: 'Unexpected end of number.',
	4: 'Invalid unicode sequence in string.',
	5: 'Invalid escape character in string.',
	6: 'Invalid characters in string. Control characters must be escaped.',
};
