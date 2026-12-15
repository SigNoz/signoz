import type { GetRuleHistoryStats200 } from 'api/generated/services/sigNoz.schemas';
import { FeatureKeys } from 'constants/features';
import ROUTES from 'constants/routes';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { featureFlagsWith, render, screen } from 'tests/test-utils';

import StatsCardsRenderer from '../StatsCardsRenderer';

const emptySeries = { labels: [], values: [] };

const statsResponse = (
	totalCurrentTriggers: number,
): GetRuleHistoryStats200 => ({
	status: 'success',
	data: {
		totalCurrentTriggers,
		totalPastTriggers: 0,
		currentAvgResolutionTime: 0,
		pastAvgResolutionTime: 0,
		currentTriggersSeries: emptySeries,
		pastTriggersSeries: emptySeries,
		currentAvgResolutionTimeSeries: emptySeries,
		pastAvgResolutionTimeSeries: emptySeries,
	},
});

const renderWithTriggers = (
	totalCurrentTriggers: number,
	isFlagOn: boolean,
): void => {
	server.use(
		rest.get(
			'http://localhost/api/v2/rules/:id/history/stats',
			(_req, res, ctx) =>
				res(ctx.status(200), ctx.json(statsResponse(totalCurrentTriggers))),
		),
	);
	render(<StatsCardsRenderer setTotalCurrentTriggers={jest.fn()} />, undefined, {
		initialRoute: `${ROUTES.ALERT_HISTORY}?ruleId=1&relativeTime=6h`,
		appContextOverrides: {
			featureFlags: featureFlagsWith(
				FeatureKeys.USE_NOTIFICATION_TEMPLATE,
				isFlagOn,
			),
		},
	});
};

const resolutionCardText = async (): Promise<string | null> => {
	const values = await screen.findAllByTestId('stats-card-value');
	return values[values.length - 1].textContent;
};

describe('StatsCardsRenderer resolution card', () => {
	it('says a rule that fired was never fully resolved with the flag on', async () => {
		renderWithTriggers(5, true);

		await expect(resolutionCardText()).resolves.toBe('Never fully resolved.');
	});

	it('says no resolutions when nothing fired with the flag on', async () => {
		renderWithTriggers(0, true);

		await expect(resolutionCardText()).resolves.toBe('No Resolutions.');
	});

	it('says no resolutions for a rule that fired with the flag off', async () => {
		renderWithTriggers(5, false);

		await expect(resolutionCardText()).resolves.toBe('No Resolutions.');
	});
});
