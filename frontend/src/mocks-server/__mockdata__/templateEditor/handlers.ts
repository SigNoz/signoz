import {
	type ResponseResolver,
	rest,
	type RestContext,
	type RestRequest,
} from 'msw';
import type {
	TemplatePreviewRequest,
	TemplateVariablesRequest,
} from 'api/notificationTemplates/types';
import { TEMPLATE_FUNCTIONS_URL } from 'api/notificationTemplates/useTemplateFunctions';
import { TEMPLATE_PREVIEW_URL } from 'api/notificationTemplates/useTemplatePreview';
import { TEMPLATE_VARIABLES_URL } from 'api/notificationTemplates/useTemplateVariables';

import { templateFunctionsFixture } from './functions';
import { templatePreviewFixture } from './preview';
import { collectRuleFieldNames } from './ruleFields';
import { templateVariablesFixture } from './variables';

export type MockTemplateEditorState = 'loaded' | 'loading' | 'error';

let editorState: MockTemplateEditorState = 'loaded';
let previewInstances = 2;

/** Sets how the handlers answer, and how many series a preview renders. */
export const resetMockTemplateEditor = (
	state: MockTemplateEditorState = 'loaded',
	instances = 2,
): void => {
	editorState = state;
	previewInstances = instances;
};

const answer =
	(
		build: (req: RestRequest) => unknown,
	): ResponseResolver<RestRequest, RestContext> =>
	async (req, res, ctx) => {
		if (editorState === 'loading') {
			return res(ctx.delay('infinite'));
		}
		if (editorState === 'error') {
			return res(
				ctx.status(500),
				ctx.json({
					status: 'error',
					error: { code: 'internal', message: 'Template service is unavailable.' },
				}),
			);
		}
		return res(ctx.json({ status: 'success', data: await build(req) }));
	};

export const templateEditorHandlers = [
	rest.get(
		`http://localhost${TEMPLATE_FUNCTIONS_URL}`,
		answer(() => templateFunctionsFixture),
	),
	rest.post(
		`http://localhost${TEMPLATE_VARIABLES_URL}`,
		answer(async (req) => {
			const rule = await req.json<TemplateVariablesRequest>();
			return templateVariablesFixture(
				collectRuleFieldNames(rule, 'groupBy'),
				rule.alertType,
			);
		}),
	),
	rest.post(
		`http://localhost${TEMPLATE_PREVIEW_URL}`,
		answer(async (req) => {
			const { rule, options } = await req.json<TemplatePreviewRequest>();
			return templatePreviewFixture({
				body: rule.notificationSettings?.notificationBody ?? '',
				ruleName: rule.alert,
				alertType: rule.alertType,
				status: options.status,
				groupByKeys: collectRuleFieldNames(rule, 'groupBy'),
				channelNames: collectRuleFieldNames(rule, 'channels'),
				instances: previewInstances,
			});
		}),
	),
];
