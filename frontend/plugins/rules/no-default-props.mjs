/**
 * Rule: no-default-props
 *
 * React 19 ignores `defaultProps` on function components without a warning, so
 * the prop arrives as `undefined`. Defaults belong in the destructured props.
 *
 * An object, array or function default goes in a module constant: written inline
 * it is a new reference on every render, which `defaultProps` never was.
 */

const message =
	'React 19 ignores `defaultProps` on function components. Use a default value in the destructured props, and a module constant for an object, array or function.';

export default {
	create(context) {
		return {
			AssignmentExpression(node) {
				const { left } = node;
				if (
					left.type === 'MemberExpression' &&
					!left.computed &&
					left.property.name === 'defaultProps'
				) {
					context.report({ node: left, message });
				}
			},
		};
	},
};
