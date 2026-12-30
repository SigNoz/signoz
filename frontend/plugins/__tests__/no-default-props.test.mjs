import { ruleTester } from './rule-tester.mjs';

const message =
	'React 19 ignores `defaultProps` on function components. Use a default value in the destructured props, and a module constant for an object, array or function.';

await ruleTester({
	rule: 'no-default-props',
	valid: [
		{
			name: 'default in the destructured props',
			code: "function Row({ size = 'md' }) {\n\treturn size;\n}",
		},
		{
			name: 'a test fixture named defaultProps',
			code: "const defaultProps = { size: 'md' };\nrender(defaultProps);",
		},
	],
	invalid: [
		{
			name: 'defaultProps assigned to a component',
			code: "function Row() {}\nRow.defaultProps = { size: 'md' };",
			errors: [{ message, line: 2, column: 1 }],
		},
	],
});
