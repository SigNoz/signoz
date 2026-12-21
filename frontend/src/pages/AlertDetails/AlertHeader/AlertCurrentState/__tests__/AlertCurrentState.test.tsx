import {
	RuletypesAlertStateDTO,
	type RulestatehistorytypesGettableRuleStateWindowDTO,
} from 'api/generated/services/sigNoz.schemas';
import { FeatureKeys } from 'constants/features';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import {
	featureFlagsWith,
	render,
	screen,
	waitForElementToBeRemoved,
} from 'tests/test-utils';

import AlertCurrentState from '../AlertCurrentState';

const HOUR = 60 * 60 * 1000;
const OVERALL_STATUS_URL =
	'http://localhost/api/v2/rules/rule-1/history/overall_status';

const band = (
	state: RuletypesAlertStateDTO,
	hoursAgo: number,
): RulestatehistorytypesGettableRuleStateWindowDTO => ({
	state,
	start: Date.now() - hoursAgo * HOUR,
	end: Date.now() - (hoursAgo - 1) * HOUR,
});

function renderState(): void {
	render(
		<AlertCurrentState ruleId="rule-1" state={RuletypesAlertStateDTO.firing} />,
		undefined,
		{
			appContextOverrides: {
				featureFlags: featureFlagsWith(FeatureKeys.USE_NOTIFICATION_TEMPLATE, true),
			},
		},
	);
}

function renderWithWindows(
	windows: RulestatehistorytypesGettableRuleStateWindowDTO[],
): void {
	server.use(
		rest.get(OVERALL_STATUS_URL, (_req, res, ctx) =>
			res(ctx.status(200), ctx.json({ status: 'success', data: windows })),
		),
	);
	renderState();
}

describe('AlertCurrentState', () => {
	it('says how long ago the rule last fired', async () => {
		renderWithWindows([
			band(RuletypesAlertStateDTO.firing, 5),
			band(RuletypesAlertStateDTO.inactive, 4),
			band(RuletypesAlertStateDTO.firing, 2),
			band(RuletypesAlertStateDTO.inactive, 1),
		]);

		await expect(
			screen.findByTestId('alert-last-fired'),
		).resolves.toHaveTextContent(/^Last fired 2 hours ago$/);
		expect(screen.getByTestId('alert-current-state-badge')).toHaveTextContent(
			/^\s*Firing$/,
		);
	});

	it('shows a skeleton until the last fired time loads', async () => {
		renderWithWindows([band(RuletypesAlertStateDTO.firing, 2)]);

		expect(screen.getByTestId('alert-last-fired-skeleton')).toBeInTheDocument();
		expect(screen.queryByTestId('alert-last-fired')).not.toBeInTheDocument();

		await screen.findByTestId('alert-last-fired');
		expect(
			screen.queryByTestId('alert-last-fired-skeleton'),
		).not.toBeInTheDocument();
	});

	it('says the rule has not fired in the lookback window', async () => {
		renderWithWindows([band(RuletypesAlertStateDTO.inactive, 2)]);

		await expect(
			screen.findByTestId('alert-last-fired'),
		).resolves.toHaveTextContent(/^Not fired in the last 30 days$/);
	});

	it('says the rule last fired before the lookback window', async () => {
		server.use(
			rest.get(OVERALL_STATUS_URL, (req, res, ctx) => {
				const start = Number(req.url.searchParams.get('start'));
				const end = Number(req.url.searchParams.get('end'));
				return res(
					ctx.status(200),
					ctx.json({
						status: 'success',
						data: [{ state: RuletypesAlertStateDTO.firing, start, end }],
					}),
				);
			}),
		);
		renderState();

		await expect(
			screen.findByTestId('alert-last-fired'),
		).resolves.toHaveTextContent(/^Last fired over 30 days ago$/);
	});

	it('says nothing about the last firing when the lookup fails', async () => {
		server.use(
			rest.get(OVERALL_STATUS_URL, (_req, res, ctx) =>
				res(ctx.status(500), ctx.json({ status: 'error' })),
			),
		);
		renderState();

		await waitForElementToBeRemoved(() =>
			screen.queryByTestId('alert-last-fired-skeleton'),
		);
		expect(screen.queryByTestId('alert-last-fired')).not.toBeInTheDocument();
	});
});
