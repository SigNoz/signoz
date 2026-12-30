/**
 * Oxlint custom rules plugin for SigNoz.
 *
 * This plugin aggregates all custom SigNoz linting rules.
 * Individual rules are defined in the ./rules directory.
 */

import noZustandGetStateInHooks from './rules/no-zustand-getstate-in-hooks.mjs';
import noNavigatorClipboard from './rules/no-navigator-clipboard.mjs';
import noUnsupportedAssetPattern from './rules/no-unsupported-asset-pattern.mjs';
import noRawAbsolutePath from './rules/no-raw-absolute-path.mjs';
import noAntdComponents from './rules/no-antd-components.mjs';
import noSignozhqUiBarrel from './rules/no-signozhq-ui-barrel.mjs';
import noCssModuleBracketAccess from './rules/no-css-module-bracket-access.mjs';
import noDashboardFetchOutsideRoot from './rules/no-dashboard-fetch-outside-root.mjs';
import noConditionalTextNodesWithSiblings from './rules/no-conditional-text-nodes-with-siblings.mjs';
import noReturnTextNodes from './rules/no-return-text-nodes.mjs';
import noMswInStoryFile from './rules/no-msw-in-story-file.mjs';
import noDirectReactRouterImport from './rules/no-direct-react-router-import.mjs';
import noTextCss from './rules/no-text-css.mjs';
import requireDisableReason from './rules/require-disable-reason.mjs';
import noDomNodeAccess from './rules/no-dom-node-access.mjs';
import noBuilderAiQueryAccess from './rules/no-builder-ai-query-access.mjs';
import noMonacoStrippedFeatures from './rules/no-monaco-stripped-features.mjs';
import noDefaultProps from './rules/no-default-props.mjs';

export default {
	meta: {
		name: 'signoz',
	},
	rules: {
		'no-zustand-getstate-in-hooks': noZustandGetStateInHooks,
		'no-navigator-clipboard': noNavigatorClipboard,
		'no-unsupported-asset-pattern': noUnsupportedAssetPattern,
		'no-raw-absolute-path': noRawAbsolutePath,
		'no-antd-components': noAntdComponents,
		'no-signozhq-ui-barrel': noSignozhqUiBarrel,
		'no-css-module-bracket-access': noCssModuleBracketAccess,
		'no-dashboard-fetch-outside-root': noDashboardFetchOutsideRoot,
		'no-conditional-text-nodes-with-siblings': noConditionalTextNodesWithSiblings,
		'no-return-text-nodes': noReturnTextNodes,
		'no-msw-in-story-file': noMswInStoryFile,
		'no-direct-react-router-import': noDirectReactRouterImport,
		'no-text-css': noTextCss,
		'require-disable-reason': requireDisableReason,
		'no-dom-node-access': noDomNodeAccess,
		'no-builder-ai-query-access': noBuilderAiQueryAccess,
		'no-monaco-stripped-features': noMonacoStrippedFeatures,
		'no-default-props': noDefaultProps,
	},
};
