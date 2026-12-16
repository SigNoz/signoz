import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';

import { templatePreviewFixture } from '../mocks/preview';
import { collectChannelNames, collectGroupByKeys } from '../mocks/ruleFields';
import { templateVariablesFixture } from '../mocks/variables';

const preview = (
	body: string,
	status: 'firing' | 'resolved' = 'firing',
	channelNames = ['ops-slack', 'oncall-pagerduty'],
): ReturnType<typeof templatePreviewFixture> =>
	templatePreviewFixture({
		body,
		ruleName: 'Checkout latency',
		alertType: RuletypesAlertTypeDTO.LOGS_BASED_ALERT,
		status,
		groupByKeys: ['service.name'],
		channelNames,
		instances: 2,
	});

const slackBodies = (body: string, status?: 'firing' | 'resolved'): string[] =>
	preview(body, status).channels[0].messages.map(
		({ bodies }) => bodies[0].content,
	);

describe('notification template editor mocks', () => {
	it('renders one HTML body per series, filling labels and bare variables', () => {
		expect(
			slackBodies('$labels.service.name at **{{ $alert.value }}**'),
		).toStrictEqual([
			'<p>checkout at <strong>2.41</strong></p>',
			'<p>payments at <strong>3.08</strong></p>',
		]);
	});

	it('marks every series after the first as simulated', () => {
		const [first, second] = preview('x').channels[0].messages;

		expect([first.simulated, second.simulated]).toStrictEqual([false, true]);
	});

	it('takes the branch that matches the status', () => {
		const body = '{{ if $alert.is_firing }}down{{ else }}up{{ end }}';

		expect(slackBodies(body, 'resolved')[0]).toBe('<p>up</p>');
	});

	it('warns about a missing variable by name, without a position', () => {
		const { warnings } = preview('ok $servce', 'firing', ['ops-slack']);

		expect(warnings).toStrictEqual([
			{
				code: 'missing_variable',
				field: 'body',
				variable: '$servce',
				message: 'Missing on every alert; shown as <unknown/missing>',
			},
		]);
	});

	it('reports an if without an end as an error', () => {
		expect(preview('{{ if $alert.is_firing }}x').errors).toStrictEqual([
			{
				code: 'invalid_template',
				field: 'body',
				message: '"if" has no matching {{ end }}.',
			},
		]);
	});

	it('sends PagerDuty the title only and says so', () => {
		const { channels, warnings } = preview('hello');

		expect(channels[1].messages[0].bodies).toStrictEqual([]);
		expect(warnings).toContainEqual({
			code: 'body_not_supported',
			field: 'body',
			channel: 'oncall-pagerduty',
			message: 'PagerDuty shows only the title',
		});
	});

	it('adds the logs action to a logs alert', () => {
		expect(
			preview('x').channels[0].messages[0].bodies[0].actions.map(
				({ label }) => label,
			),
		).toStrictEqual(['View Related Logs']);
	});

	it('lists title and body variables, labels without the leading $', () => {
		const { titleVariables, bodyVariables } = templateVariablesFixture([
			'service.name',
		]);

		expect(titleVariables.map(({ name }) => name)).toContain(
			'alert.total_firing',
		);
		expect(bodyVariables.map(({ name }) => name)).toContain(
			'labels.service.name',
		);
	});

	it('reads group-by keys and channels from anywhere in the rule', () => {
		const rule = {
			condition: {
				compositeQuery: {
					queries: [{ spec: { groupBy: [{ name: 'host.name' }] } }],
				},
				thresholds: { spec: [{ channels: ['ops-slack'] }] },
			},
		};

		expect(collectGroupByKeys(rule)).toStrictEqual(['host.name']);
		expect(collectChannelNames(rule)).toStrictEqual(['ops-slack']);
	});

	it('names the missing link of another signal instead of a missing variable', () => {
		const { warnings } = preview('[Traces]($trace.url)', 'firing', ['ops-slack']);

		expect(warnings).toStrictEqual([
			{
				code: 'link_unavailable',
				field: 'body',
				variable: '$trace.url',
				message: 'This alert has no traces link; the link will be empty',
			},
		]);
	});

	it('renders the alert name as the title', () => {
		const { channels } = templatePreviewFixture({
			body: 'x',
			ruleName: 'High error logs in $labels.service.name',
			alertType: RuletypesAlertTypeDTO.LOGS_BASED_ALERT,
			status: 'firing',
			groupByKeys: ['service.name'],
			channelNames: ['ops-slack'],
			instances: 1,
		});

		expect(channels[0].messages[0].title).toBe('High error logs in checkout');
	});

	it.each([
		[RuletypesAlertTypeDTO.METRIC_BASED_ALERT, []],
		[RuletypesAlertTypeDTO.LOGS_BASED_ALERT, ['log.url']],
		[RuletypesAlertTypeDTO.TRACES_BASED_ALERT, ['trace.url']],
		[RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT, ['exception.url']],
	])('offers %s only its own signal link', (alertType, links) => {
		const names = templateVariablesFixture([], alertType).bodyVariables.map(
			({ name }) => name,
		);

		expect(
			names.filter((name) => name.endsWith('.url') && name !== 'rule.url'),
		).toStrictEqual(links);
	});

	it('fills the $value and $threshold shortcuts', () => {
		expect(slackBodies('$value over $threshold')).toStrictEqual([
			'<p>2.41 over 2</p>',
			'<p>3.08 over 2</p>',
		]);
	});
});
