import {
	RuletypesAlertStateDTO,
	type RulestatehistorytypesGettableRuleStateHistoryDTO,
} from 'api/generated/services/sigNoz.schemas';
import { FeatureKeys } from 'constants/features';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { featureFlagsWith, render, screen } from 'tests/test-utils';

import AlertCurrentState from '../AlertCurrentState';

const HOUR = 60 * 60 * 1000;

const firedItem = (
	unixMilli: number,
): RulestatehistorytypesGettableRuleStateHistoryDTO => ({
	ruleId: 'rule-1',
	ruleName: 'High error rate',
	fingerprint: 1,
	labels: [],
	overallState: RuletypesAlertStateDTO.firing,
	overallStateChanged: true,
	state: RuletypesAlertStateDTO.firing,
	stateChanged: true,
	unixMilli,
	value: 1,
});

function renderWithTimeline(
	items: RulestatehistorytypesGettableRuleStateHistoryDTO[],
): URLSearchParams[] {
	const requests: URLSearchParams[] = [];
	server.use(
		rest.get(
			'http://localhost/api/v2/rules/rule-1/history/timeline',
			(req, res, ctx) => {
				requests.push(req.url.searchParams);
				return res(
					ctx.status(200),
					ctx.json({
						status: 'success',
						data: { items, total: items.length, nextCursor: '' },
					}),
				);
			},
		),
	);
	render(
		<AlertCurrentState ruleId="rule-1" state={RuletypesAlertStateDTO.firing} />,
		undefined,
		{
			appContextOverrides: {
				featureFlags: featureFlagsWith(FeatureKeys.USE_NOTIFICATION_TEMPLATE, true),
			},
		},
	);
	return requests;
}

describe('AlertCurrentState', () => {
	it('says how long ago the rule last fired', async () => {
		const requests = renderWithTimeline([firedItem(Date.now() - 2 * HOUR)]);

		await expect(
			screen.findByTestId('alert-last-fired'),
		).resolves.toHaveTextContent(/^Last fired 2 hours ago$/);
		expect(screen.getByTestId('alert-current-state-badge')).toHaveTextContent(
			/^\s*Firing$/,
		);
		expect({
			state: requests[0].get('state'),
			limit: requests[0].get('limit'),
			order: requests[0].get('order'),
		}).toStrictEqual({ state: 'firing', limit: '1', order: 'desc' });
	});

	it('shows a skeleton until the last fired time loads', async () => {
		renderWithTimeline([firedItem(Date.now() - 2 * HOUR)]);

		expect(screen.getByTestId('alert-last-fired-skeleton')).toBeInTheDocument();
		expect(screen.queryByTestId('alert-last-fired')).not.toBeInTheDocument();

		await screen.findByTestId('alert-last-fired');
		expect(
			screen.queryByTestId('alert-last-fired-skeleton'),
		).not.toBeInTheDocument();
	});

	it('says the rule has not fired in the lookback window', async () => {
		renderWithTimeline([]);

		await expect(
			screen.findByTestId('alert-last-fired'),
		).resolves.toHaveTextContent(/^Not fired in the last 30 days$/);
	});
});
