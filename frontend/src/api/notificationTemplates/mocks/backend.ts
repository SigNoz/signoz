import type {
	ApiEnvelope,
	TemplateFunction,
	TemplatePreview,
	TemplatePreviewRequest,
	TemplateVariables,
	TemplateVariablesRequest,
} from '../types';

import { templateFunctionsFixture } from './functions';
import { templatePreviewFixture } from './preview';
import { collectChannelNames, collectGroupByKeys } from './ruleFields';
import { templateVariablesFixture } from './variables';

/** How the in-memory editor APIs answer until the backend serves them. */
export type MockTemplateEditorState = 'loaded' | 'loading' | 'error';

let editorState: MockTemplateEditorState = 'loaded';
let previewInstances = 2;

export const resetMockTemplateEditor = (
	state: MockTemplateEditorState = 'loaded',
	instances = 2,
): void => {
	editorState = state;
	previewInstances = instances;
};

const answer = <T>(build: () => T): Promise<ApiEnvelope<T>> => {
	if (editorState === 'loading') {
		return new Promise<ApiEnvelope<T>>(() => {});
	}
	if (editorState === 'error') {
		return Promise.reject(new Error('Template service is unavailable.'));
	}
	return Promise.resolve({ status: 'success', data: build() });
};

/** `POST /api/v2/rules/editor/template_variables` */
export const getMockTemplateVariables = (
	rule: TemplateVariablesRequest,
): Promise<ApiEnvelope<TemplateVariables>> =>
	answer(() =>
		templateVariablesFixture(collectGroupByKeys(rule), rule.alertType),
	);

/** `GET /api/v2/template_functions` */
export const getMockTemplateFunctions = (): Promise<
	ApiEnvelope<TemplateFunction[]>
> => answer(() => templateFunctionsFixture);

/** `POST /api/v2/rules/editor/template_preview` */
export const getMockTemplatePreview = ({
	rule,
	options,
}: TemplatePreviewRequest): Promise<ApiEnvelope<TemplatePreview>> =>
	answer(() =>
		templatePreviewFixture({
			body: rule.notificationSettings?.notificationBody ?? '',
			ruleName: rule.alert,
			alertType: rule.alertType,
			status: options.status,
			groupByKeys: collectGroupByKeys(rule),
			channelNames: collectChannelNames(rule),
			instances: previewInstances,
		}),
	);
