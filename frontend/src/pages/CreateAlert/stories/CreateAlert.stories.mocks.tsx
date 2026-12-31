/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import removeLocalStorageKey from 'api/browser/localstorage/remove';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { RuletypesRuleTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { resetMockTemplateEditor } from 'mocks-server/__mockdata__/templateEditor/handlers';
import { LOCALSTORAGE } from 'constants/localStorage';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { getCreateAlertLink } from 'container/ExplorerActions/utils';
import { DEFAULT_PANEL_TYPE } from 'container/LLMObservability/Explorer/constants';
import { getAlertQuery } from 'container/LLMObservability/Explorer/explorerUtils';
import { rest } from 'msw';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import { toAlertTypeDTO } from 'types/api/alerts/convert';

import { getRuleCreateChecks } from 'container/CreateAlert/ruleSaveChecks';
import {
	TEMPLATE_CREATE_CHECKS,
	TEMPLATE_LIST_CHECKS,
} from 'pages/AlertList/NotificationTemplates/constants';
import {
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from 'mocks-server/__mockdata__/notificationTemplates';
import {
	buildNotificationChannelAttachPermission,
	NotificationChannelCreatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/notification-channel.permissions';

import { grantsAll } from '@/storybook/access/access';
import {
	choiceControl,
	countControl,
	toggleControl,
} from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	alertFieldKeysResponse,
	alertFieldValuesResponse,
	alertMetricMetadataResponse,
	alertMetricsResponse,
	alertPreviewSeries,
} from '../../AlertList/stories/__story_mockdata__/alertQuery';
import {
	notificationChannelsResponse,
	CHANNEL_MAX,
} from '../../AlertList/stories/__story_mockdata__/alerts';
import { notificationTemplateConfig } from '../../AlertList/stories/__story_mockdata__/notificationTemplateFlag';
import { aiExplorerQuery } from '../../LLMObservability/Explorer/stories/__story_mockdata__/explorer';

/**
 * Which alert the page is building. The page reads this off the URL, so the
 * control is a route rather than a response: with neither a type nor a query it
 * stays on the picker and everything else opens the form.
 */
const ALERT_MODES = [
	'select-type',
	'metrics',
	'logs',
	'traces',
	'ai-traces',
	'ai-traces-explorer',
	'exceptions',
	'anomaly',
] as const;

type AlertMode = (typeof ALERT_MODES)[number];

const ALERT_TYPE_BY_MODE: Partial<Record<AlertMode, AlertTypes>> = {
	metrics: AlertTypes.METRICS_BASED_ALERT,
	logs: AlertTypes.LOGS_BASED_ALERT,
	traces: AlertTypes.TRACES_BASED_ALERT,
	'ai-traces': AlertTypes.AI_TRACES_BASED_ALERT,
	exceptions: AlertTypes.EXCEPTIONS_BASED_ALERT,
	anomaly: AlertTypes.METRICS_BASED_ALERT,
};

const routeFor = (mode: AlertMode): string => {
	// The AI explorer's Create an alert sends only the query; the page reads the type off it.
	if (mode === 'ai-traces-explorer') {
		return getCreateAlertLink({
			query: getAlertQuery(aiExplorerQuery(), DEFAULT_PANEL_TYPE),
			panelType: DEFAULT_PANEL_TYPE,
		});
	}

	const alertType = ALERT_TYPE_BY_MODE[mode];

	if (!alertType) {
		return ROUTES.ALERTS_NEW;
	}

	const params = new URLSearchParams({
		[QueryParams.alertType]: alertType,
		[QueryParams.ruleType]:
			mode === 'anomaly'
				? RuletypesRuleTypeDTO.anomaly_rule
				: RuletypesRuleTypeDTO.threshold_rule,
		[QueryParams.relativeTime]: '6h',
	});

	return `${ROUTES.ALERTS_NEW}?${params.toString()}`;
};

const FORM = 'Create alert · form';

const TEST_NOTIFICATIONS = ['sent', 'no-alerts'] as const;
type TestNotification = (typeof TEST_NOTIFICATIONS)[number];

const MESSAGE = 'Create alert · notification message';

const TEMPLATE_APIS = ['ok', 'failing'] as const;
type TemplateApi = (typeof TEMPLATE_APIS)[number];

/**
 * The template editor's APIs aren't served yet: the form reads in-memory
 * stand-ins, so the message controls seed those modules, not msw.
 */
export const createAlertMocks = defineStoryMocks({
	controls: {
		alertMode: choiceControl<AlertMode>('Alert being created', {
			group: FORM,
			options: ALERT_MODES,
			value: 'metrics',
		}),
		channels: countControl('Notification channels', {
			group: FORM,
			description: 'What a threshold can be routed to.',
			value: 5,
			max: CHANNEL_MAX,
		}),
		previewSeries: countControl('Preview series', {
			group: FORM,
			description:
				'Lines the chart above the condition draws once the query has something to run. A new metric alert has no metric picked yet, so it draws nothing until one is.',
			value: 3,
			max: 6,
		}),
		testNotification: choiceControl<TestNotification>('Test notification', {
			group: 'Create alert · form',
			description:
				'What the test run finds. `sent` raises the success toast, `no-alerts` the error toast saying the condition was not met.',
			options: TEST_NOTIFICATIONS,
			value: 'sent',
		}),
		notificationTemplates: toggleControl('use_notification_template', {
			group: MESSAGE,
			description:
				'Notification templates: the message becomes a template body with Preview and Browse templates, and the alert name is the title.',
			value: false,
		}),
		templateApi: choiceControl<TemplateApi>('Template APIs', {
			group: MESSAGE,
			description:
				'The variables, preview and templates APIs. `failing` leaves the editor with only group-by label variables, no default body, and an error in Preview and the templates drawer.',
			options: TEMPLATE_APIS,
			value: 'ok',
		}),
		firingSeries: countControl('Firing series in the preview', {
			group: MESSAGE,
			description: 'Bodies the Preview tab renders, one per series.',
			value: 2,
			max: 3,
		}),
		teamTemplates: toggleControl('Team templates', {
			group: MESSAGE,
			description:
				"The team's own templates in Browse templates. Off leaves only SigNoz's, offered under the empty state.",
			value: true,
		}),
		templatesIntro: toggleControl('First-visit dialog', {
			group: MESSAGE,
			description:
				'The one-time dialog saying notifications are now written on the alert. Off means it has been seen.',
			value: false,
		}),
	},
	handlers: (values, response) => [
		rest.post('http://localhost/api/v2/rules', (_req, res, ctx) =>
			res(ctx.status(201), ctx.json({ status: 'success', data: null })),
		),

		rest.post('http://localhost/api/v2/rules/test', (_req, res, ctx) =>
			res(
				ctx.status(200),
				ctx.json({
					status: 'success',
					data: {
						alertCount: values.testNotification === 'no-alerts' ? 0 : 2,
						message: 'Rule tested against the last 6 hours',
					},
				}),
			),
		),

		rest.get(
			'http://localhost/api/v2/notification_channels',
			response.json(() => notificationChannelsResponse(values.channels)),
		),

		rest.post(
			'http://localhost/api/v5/query_range',
			response.json(async (req) => alertPreviewSeries(values.previewSeries, req)),
		),

		rest.get(
			'http://localhost/api/v2/metrics',
			response.json((req) =>
				alertMetricsResponse(req.url.searchParams.get('searchText') ?? ''),
			),
		),

		rest.get(
			'http://localhost/api/v2/metrics/metadata',
			response.json((req) =>
				alertMetricMetadataResponse(req.url.searchParams.get('metricName') ?? ''),
			),
		),

		rest.get(
			'http://localhost/api/v1/fields/keys',
			response.json((req) =>
				alertFieldKeysResponse(req.url.searchParams.get('searchText') ?? ''),
			),
		),

		rest.get(
			'http://localhost/api/v1/fields/values',
			response.json((req) =>
				alertFieldValuesResponse(
					req.url.searchParams.get('name') ?? '',
					req.url.searchParams.get('searchText') ?? '',
				),
			),
		),
	],
	config: (values) => ({
		route: routeFor(values.alertMode),
		...notificationTemplateConfig(values.notificationTemplates),
	}),
	effect: (values) => {
		const backend = values.templateApi === 'failing' ? 'error' : 'loaded';
		resetMockTemplateEditor(backend, values.firingSeries);
		resetMockNotificationTemplates(
			values.teamTemplates
				? NOTIFICATION_TEMPLATE_SEEDS
				: NOTIFICATION_TEMPLATE_SEEDS.filter(({ type }) => type === 'managed'),
			backend,
		);
		if (values.templatesIntro) {
			removeLocalStorageKey(LOCALSTORAGE.NOTIFICATION_TEMPLATES_INTRO_SEEN);
		} else {
			setLocalStorageKey(LOCALSTORAGE.NOTIFICATION_TEMPLATES_INTRO_SEEN, 'true');
		}
	},
});

const untilLoaded = { timeout: 15_000 };

type CreateAlertArgs = PageStoryArgs<typeof createAlertMocks>;

/** `ops-slack`, the channel `fillValidAlert` picks: the first one listed. */
/** A mode with no type in the URL opens a metrics rule; the AI explorer's carries AI traces. */
const alertTypeOf = (mode: AlertMode): AlertTypes =>
	mode === 'ai-traces-explorer'
		? AlertTypes.AI_TRACES_BASED_ALERT
		: (ALERT_TYPE_BY_MODE[mode] ?? AlertTypes.METRICS_BASED_ALERT);

/** Browse templates lists a table only when the team has a template for the rule's signal. */
export const hasTeamTemplatesFor = (args: CreateAlertArgs): boolean =>
	args.teamTemplates &&
	NOTIFICATION_TEMPLATE_SEEDS.some(
		({ type, alertType }) =>
			type === 'custom' &&
			alertType === toAlertTypeDTO(alertTypeOf(args.alertMode)),
	);

export const STORY_CHANNEL_ID = '1';

/**
 * Whether a rule notifying the story channel can be saved and tested: the
 * channel is listed, and the checks pass or failed open.
 */
export const canWriteRule = (args: CreateAlertArgs): boolean =>
	args.channels > 0 &&
	(args.authzState === 'error' ||
		grantsAll(args, ...getRuleCreateChecks([STORY_CHANNEL_ID])));

/** Whether the picker takes the story channel: it needs `attach` on the channel. */
export const canPickStoryChannel = (args: CreateAlertArgs): boolean =>
	args.channels > 0 &&
	(args.authzState === 'error' ||
		grantsAll(args, buildNotificationChannelAttachPermission(STORY_CHANNEL_ID)));

/** The checks Save and Test notification name when a rule with the story channel is refused. */
export const deniedWriteChecks = (args: CreateAlertArgs): string =>
	getRuleCreateChecks([STORY_CHANNEL_ID])
		.filter((check) => !grantsAll(args, check))
		.join(',');

/** Whether Save as template is unlocked: `create` on templates, or the check failed open. */
export const canListTemplates = (args: CreateAlertArgs): boolean =>
	args.authzState === 'error' || grantsAll(args, ...TEMPLATE_LIST_CHECKS);

export const canCreateTemplate = (args: CreateAlertArgs): boolean =>
	args.authzState === 'error' || grantsAll(args, ...TEMPLATE_CREATE_CHECKS);

/** Whether an empty picker offers to create a channel. */
export const offersChannelCreate = (args: CreateAlertArgs): boolean =>
	args.authzState === 'error' ||
	grantsAll(args, NotificationChannelCreatePermission);

export const fillValidAlert = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	const canvas = within(canvasElement);

	await userEvent.type(
		await canvas.findByTestId('alert-name-input-field', undefined, untilLoaded),
		'Toast alert',
	);
	const channels = await canvas.findByTestId(
		'threshold-notification-channel-select',
		undefined,
		untilLoaded,
	);

	await userEvent.click(within(channels).getByRole('combobox'));
	await userEvent.click(await screen.findByTitle('ops-slack'));
	await userEvent.keyboard('{Escape}');
};

export const clickFooterButton = async (
	canvasElement: HTMLElement,
	testId: string,
): Promise<void> => {
	const button = await within(canvasElement).findByTestId(testId);

	// Disabled until its permission check answers.
	await waitFor(async () => {
		await expect(button).toHaveAttribute('aria-disabled', 'false');
	}, untilLoaded);
	await userEvent.click(button);
};
