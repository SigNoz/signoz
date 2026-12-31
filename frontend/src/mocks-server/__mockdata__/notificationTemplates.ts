import {
	ResponseComposition,
	ResponseResolver,
	rest,
	RestContext,
	RestRequest,
} from 'msw';
import {
	type NotificationtemplatetypesNotificationTemplateDTO as NotificationTemplate,
	type NotificationtemplatetypesPostableNotificationTemplateDTO as PostableNotificationTemplate,
	NotificationtemplatetypesTemplateTypeDTO as TemplateType,
	type NotificationtemplatetypesUpdatableNotificationTemplateDTO as UpdatableNotificationTemplate,
	RuletypesAlertTypeDTO,
} from 'api/generated/services/sigNoz.schemas';

const METRICS_BODY = [
	'{{ if $alert.is_firing }}',
	'**$rule.name** is at **$value**, $rule.threshold.op the threshold of $threshold.',
	'{{ else }}',
	'**$rule.name** is back under $threshold.',
	'{{ end }}',
	'',
	'| Label | Value |',
	'| --- | --- |',
	'{{ range $key, $value := $labels }}| {{ $key }} | {{ $value }} |',
	'{{ end }}',
	'',
	'[Open alert]($rule.url)',
].join('\n');

const LOGS_BODY = [
	'{{ if $alert.is_firing }}',
	'**$value** matching logs in the last window for **$rule.name**.',
	'{{ else }}',
	'Log volume for **$rule.name** is back to normal.',
	'{{ end }}',
	'',
	'[View logs]($log.url) · [Open alert]($rule.url)',
].join('\n');

const TRACES_BODY = [
	'{{ if $alert.is_firing }}',
	'**$rule.name**: $value against a threshold of $threshold.',
	'{{ else }}',
	'**$rule.name** has recovered.',
	'{{ end }}',
	'',
	'[View traces]($trace.url) · [Open alert]($rule.url)',
].join('\n');

const EXCEPTIONS_BODY = [
	'{{ if $alert.is_firing }}',
	'**$value** exceptions for **$rule.name**.',
	'{{ else }}',
	'Exceptions for **$rule.name** are back under $threshold.',
	'{{ end }}',
	'',
	'[View exceptions]($exception.url) · [Open alert]($rule.url)',
].join('\n');

const SEEDED_AT = '2026-01-12T00:00:00Z';

const managedDefault = (
	id: string,
	name: string,
	description: string,
	alertType: RuletypesAlertTypeDTO,
	body: string,
): NotificationTemplate => ({
	id,
	name,
	description,
	body,
	alertType,
	type: TemplateType.managed,
	isDefault: true,
	createdAt: SEEDED_AT,
	updatedAt: SEEDED_AT,
});

/** One managed default per alert type, as the backend seeds each org, then custom ones. */
export const NOTIFICATION_TEMPLATE_SEEDS: NotificationTemplate[] = [
	managedDefault(
		'default-metrics',
		'Metrics default',
		'The value against the threshold, with labels as a table',
		RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
		METRICS_BODY,
	),
	managedDefault(
		'default-logs',
		'Logs default',
		'The matching log count, with a logs link',
		RuletypesAlertTypeDTO.LOGS_BASED_ALERT,
		LOGS_BODY,
	),
	managedDefault(
		'default-traces',
		'Traces default',
		'The breaching value, with a traces link',
		RuletypesAlertTypeDTO.TRACES_BASED_ALERT,
		TRACES_BODY,
	),
	managedDefault(
		'default-ai-traces',
		'AI traces default',
		'The breaching value, with a traces link',
		RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT,
		TRACES_BODY,
	),
	managedDefault(
		'default-exceptions',
		'Exceptions default',
		'The exception count, with an exceptions link',
		RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT,
		EXCEPTIONS_BODY,
	),
	{
		id: 'tpl-oncall-brief',
		name: 'On-call brief',
		description: 'One line for pagers: what, where, how bad',
		body: '$rule.severity | $rule.name | $labels.service.name at $value',
		alertType: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
		type: TemplateType.custom,
		isDefault: false,
		createdBy: 'ops@acme.io',
		createdAt: '2026-05-25T16:40:00Z',
		updatedBy: 'ops@acme.io',
		updatedAt: '2026-05-28T09:12:00Z',
	},
	{
		id: 'tpl-payments-oncall',
		name: 'Payments on-call',
		description: 'Short body with runbook link',
		body:
			'🚨 **$labels.service.name**: $value errors in 5m\n\n[Runbook](https://wiki.example.com/payments) · [Logs]($log.url)',
		alertType: RuletypesAlertTypeDTO.LOGS_BASED_ALERT,
		type: TemplateType.custom,
		isDefault: false,
		createdBy: 'sre@acme.io',
		createdAt: '2026-04-04T09:14:00Z',
		updatedBy: 'sre@acme.io',
		updatedAt: '2026-04-04T09:14:00Z',
	},
	{
		id: 'tpl-pod-restarts',
		name: 'Kubernetes pod restarts',
		description: 'Namespace and pod of the restarting workload',
		body: [
			'**$rule.name**',
			'',
			'- Namespace: `$labels.k8s.namespace.name`',
			'- Pod: `$labels.k8s.pod.name`',
			'',
			'[Open alert]($rule.url)',
		].join('\n'),
		alertType: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
		type: TemplateType.custom,
		isDefault: false,
		createdBy: 'platform@acme.io',
		createdAt: '2026-02-28T07:30:00Z',
		updatedBy: 'ops@acme.io',
		updatedAt: '2026-06-01T11:05:00Z',
	},
];

const NOTIFICATION_TEMPLATES_URL =
	'http://localhost/api/v1/notification_templates';
const AUTHOR = 'test@test.com';

export type MockTemplateBackendState = 'loaded' | 'loading' | 'error';

let templates: NotificationTemplate[] = [...NOTIFICATION_TEMPLATE_SEEDS];
let backendState: MockTemplateBackendState = 'loaded';

/** Reseeds the in-memory backend the handlers answer from. */
export const resetMockNotificationTemplates = (
	next: NotificationTemplate[] = NOTIFICATION_TEMPLATE_SEEDS,
	state: MockTemplateBackendState = 'loaded',
): void => {
	templates = [...next];
	backendState = state;
};

export const mockNotificationTemplates = (): NotificationTemplate[] => [
	...templates,
];

/** A new default takes over from its alert type's previous one. */
const clearDefault = (alertType: RuletypesAlertTypeDTO): void => {
	templates = templates.map((template) =>
		template.alertType === alertType && template.isDefault
			? { ...template, isDefault: false }
			: template,
	);
};

const errorBody = (code: string, message: string): object => ({
	status: 'error',
	error: { code, message },
});

type Handler = ResponseResolver<RestRequest, RestContext>;

/** Answers like the backend while the store holds `loaded`; hangs or fails otherwise. */
const guard =
	(handler: Handler): Handler =>
	(req, res, ctx) => {
		if (backendState === 'loading') {
			return res(ctx.delay('infinite'));
		}
		if (backendState === 'error') {
			return res(
				ctx.status(500),
				ctx.json(errorBody('internal', 'Failed to load notification templates')),
			);
		}
		return handler(req, res, ctx);
	};

const notFound = (
	req: RestRequest,
	res: ResponseComposition,
	ctx: RestContext,
): ReturnType<ResponseComposition> =>
	res(
		ctx.status(404),
		ctx.json(
			errorBody(
				'notification_template_not_found',
				`notification template ${String(req.params.id)} not found`,
			),
		),
	);

/** Mirrors `/api/v1/notification_templates`: managed templates take only `isDefault`. */
export const notificationTemplateHandlers = [
	rest.get(
		NOTIFICATION_TEMPLATES_URL,
		guard((req, res, ctx) => {
			const alertType = req.url.searchParams.get('alertType');
			return res(
				ctx.status(200),
				ctx.json({
					status: 'success',
					data: templates.filter(
						(template) => !alertType || template.alertType === alertType,
					),
				}),
			);
		}),
	),
	rest.post(
		NOTIFICATION_TEMPLATES_URL,
		guard(async (req, res, ctx) => {
			const postable = await req.json<PostableNotificationTemplate>();
			const now = new Date().toISOString();
			const created: NotificationTemplate = {
				...postable,
				name: postable.name.trim(),
				isDefault: postable.isDefault ?? false,
				id: `tpl-${Date.now()}`,
				type: TemplateType.custom,
				createdBy: AUTHOR,
				createdAt: now,
				updatedBy: AUTHOR,
				updatedAt: now,
			};
			if (created.isDefault) {
				clearDefault(created.alertType);
			}
			templates = [created, ...templates];
			return res(ctx.status(201), ctx.json({ status: 'success', data: created }));
		}),
	),
	rest.get(
		`${NOTIFICATION_TEMPLATES_URL}/:id`,
		guard((req, res, ctx) => {
			const found = templates.find(({ id }) => id === req.params.id);
			return found
				? res(ctx.status(200), ctx.json({ status: 'success', data: found }))
				: notFound(req, res, ctx);
		}),
	),
	rest.put(
		`${NOTIFICATION_TEMPLATES_URL}/:id`,
		guard(async (req, res, ctx) => {
			const found = templates.find(({ id }) => id === req.params.id);
			if (!found) {
				return notFound(req, res, ctx);
			}
			const updatable = await req.json<UpdatableNotificationTemplate>();
			const isDefault = updatable.isDefault ?? false;
			if (found.isDefault && !isDefault) {
				return res(
					ctx.status(400),
					ctx.json(
						errorBody(
							'notification_template_invalid_input',
							'make another template the default instead',
						),
					),
				);
			}
			const updated: NotificationTemplate = {
				...found,
				...(found.type === TemplateType.custom && {
					name: updatable.name.trim(),
					description: updatable.description,
					body: updatable.body,
				}),
				isDefault,
				updatedBy: AUTHOR,
				updatedAt: new Date().toISOString(),
			};
			if (isDefault && !found.isDefault) {
				clearDefault(found.alertType);
			}
			templates = templates.map((template) =>
				template.id === found.id ? updated : template,
			);
			return res(ctx.status(200), ctx.json({ status: 'success', data: updated }));
		}),
	),
	rest.delete(
		`${NOTIFICATION_TEMPLATES_URL}/:id`,
		guard((req, res, ctx) => {
			const found = templates.find(({ id }) => id === req.params.id);
			if (!found) {
				return notFound(req, res, ctx);
			}
			if (found.type === TemplateType.managed) {
				return res(
					ctx.status(403),
					ctx.json(
						errorBody(
							'notification_template_read_only',
							"managed notification templates can't be deleted",
						),
					),
				);
			}
			templates = templates.filter(({ id }) => id !== found.id);
			// The shipped managed default takes over again.
			if (found.isDefault) {
				templates = templates.map((template) =>
					template.alertType === found.alertType &&
					template.type === TemplateType.managed
						? { ...template, isDefault: true }
						: template,
				);
			}
			return res(ctx.status(204));
		}),
	),
];
