import { shouldProvideCompletions } from '../jsonSchema.config';

describe('shouldProvideCompletions', () => {
	describe('cursor position validation', () => {
		it('returns true when cursor is after opening bracket', () => {
			expect(shouldProvideCompletions('[')).toBe(true);
		});

		it('returns true when cursor is after comma at root level', () => {
			expect(shouldProvideCompletions('[{},\n')).toBe(true);
		});

		it('returns true with whitespace before bracket', () => {
			expect(shouldProvideCompletions('  \n  [')).toBe(true);
		});

		it('returns true with whitespace before comma', () => {
			expect(shouldProvideCompletions('[{}  ,  ')).toBe(true);
		});

		it('returns false when cursor is in middle of text', () => {
			expect(shouldProvideCompletions('[{"foo"')).toBe(false);
		});

		it('returns false when cursor is after closing bracket', () => {
			expect(shouldProvideCompletions('[]')).toBe(false);
		});

		it('returns false when cursor is after colon', () => {
			expect(shouldProvideCompletions('[{"key":')).toBe(false);
		});
	});

	describe('brace depth validation', () => {
		it('returns false when cursor is inside an object', () => {
			expect(shouldProvideCompletions('[{')).toBe(false);
		});

		it('returns false when cursor is inside nested object', () => {
			const text = '[{"objectGroup": {"resource": {';
			expect(shouldProvideCompletions(text)).toBe(false);
		});

		it('returns true when all objects are closed and at comma', () => {
			const text = '[{"objectGroup": {"resource": {}}}],';
			expect(shouldProvideCompletions(text)).toBe(true);
		});

		it('returns true after complete object with comma', () => {
			const text = `[{
  "objectGroup": {
    "resource": { "kind": "dashboard", "type": "object" },
    "selectors": ["*"]
  },
  "relation": "read"
},`;
			expect(shouldProvideCompletions(text)).toBe(true);
		});

		it('returns false inside partial object after comma', () => {
			const text = `[{
  "objectGroup": {
    "resource": { "kind": "dashboard", "type": "object" },`;
			expect(shouldProvideCompletions(text)).toBe(false);
		});
	});

	describe('edge cases', () => {
		it('handles empty string', () => {
			expect(shouldProvideCompletions('')).toBe(false);
		});

		it('handles only whitespace', () => {
			expect(shouldProvideCompletions('   \n\t  ')).toBe(false);
		});

		it('handles unbalanced braces (more closing) - no completions for malformed JSON', () => {
			expect(shouldProvideCompletions('[{}}},')).toBe(false);
		});
	});
});
