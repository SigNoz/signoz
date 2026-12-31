/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import type { GlobalMockArgs } from '@/storybook/globals';
import { isCloudShell, shellLicense } from '@/storybook/globals/appShellMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';
import type { createAlertMocks } from 'pages/CreateAlert/stories/CreateAlert.stories.mocks';
import type { meterMocks } from 'pages/MeterExplorer/stories/MeterExplorer.stories.mocks';
import { hasPendingRule } from 'pages/MetricsExplorer/stories/__story_mockdata__/metricsExplorer';
import type { metricsMocks } from 'pages/MetricsExplorer/stories/MetricsExplorerPage.stories.mocks';
import { LicensePlatform, LicenseState } from 'types/api/licensesV3/getActive';

type CreateAlertArgs = PageStoryArgs<typeof createAlertMocks>;
type MeterArgs = PageStoryArgs<typeof meterMocks>;
type MetricsArgs = PageStoryArgs<typeof metricsMocks>;

/** The pages fetch before they render, which outlasts the 1s default. */
const untilLoaded = { timeout: 15_000 };

const offersCancelSubscription = (
	args: Pick<GlobalMockArgs, 'license' | 'banner'>,
): boolean => {
	const license = shellLicense(args);

	return (
		license?.platform === LicensePlatform.CLOUD &&
		license.state === LicenseState.ACTIVATED
	);
};

export const showsPendingActivation = async ({
	args,
}: {
	args: Pick<
		MetricsArgs,
		| 'tab'
		| 'drawer'
		| 'drawerMetric'
		| 'rules'
		| 'pendingRules'
		| 'volumeControl'
		| 'license'
		| 'dataState'
	>;
}): Promise<void> => {
	const licensed = args.license === 'cloud' || args.license === 'enterprise';

	if (
		!licensed ||
		!args.volumeControl ||
		args.tab !== 'summary' ||
		args.drawer !== 'details' ||
		args.dataState !== 'loaded' ||
		!hasPendingRule(args.drawerMetric, args.rules, args.pendingRules)
	) {
		return;
	}

	await screen.findByTestId(
		'volume-control-pending-banner',
		undefined,
		untilLoaded,
	);
};

export const showsCancelSubscription = async ({
	args,
}: {
	args: Pick<GlobalMockArgs, 'license' | 'banner' | 'dataState'>;
}): Promise<void> => {
	if (!offersCancelSubscription(args)) {
		return;
	}

	await screen.findByTestId('cancel-subscription-btn', undefined, untilLoaded);

	// The usage table pushes the banner down once it lands, so the scroll waits
	// for it. A revoked read permission never renders it.
	if (args.dataState !== 'loading') {
		await screen
			.findByText(/Billing metrics are updated once every 24 hours/, undefined, {
				timeout: 5_000,
			})
			.catch(() => undefined);
	}

	// The button is swapped once its permission check answers, so it is looked up
	// again.
	screen.getByTestId('cancel-subscription-btn').scrollIntoView({
		block: 'center',
	});
};

export const showsClickHouseInfo = async ({
	canvasElement,
	args,
}: {
	canvasElement: HTMLElement;
	args: Pick<CreateAlertArgs, 'alertMode'>;
}): Promise<void> => {
	// The picker has no query section, and anomaly rules disable the tab.
	if (args.alertMode === 'select-type' || args.alertMode === 'anomaly') {
		return;
	}

	await userEvent.click(
		await within(canvasElement).findByTestId(
			'clickhouse-tab',
			undefined,
			untilLoaded,
		),
	);
	const link = await screen.findByText(
		/Learn to write faster, optimized queries/,
		undefined,
		untilLoaded,
	);

	link.scrollIntoView({ block: 'center' });
};

type MeterNoticeArgs = Pick<
	MeterArgs,
	'tab' | 'timeRange' | 'license' | 'banner' | 'billingNotice' | 'dataState'
>;

/**
 * A query still open when the play ends is answered by the next story's
 * handlers. Panels below the fold keep their loader until they are scrolled to.
 */
const waitForPanelsOnScreen = (): Promise<void> =>
	waitFor(async () => {
		screen.getAllByTestId(/^((number|bar)-panel-renderer|panel-error)$/);
		await expect(
			screen
				.queryAllByTestId('panel-loading')
				.filter(
					(loader) => loader.getBoundingClientRect().top < window.innerHeight,
				),
		).toHaveLength(0);
	}, untilLoaded);

/** The notices sit on the Meter tab and are decided before any data lands. */
const meterNotice =
	(text: RegExp, isShown: (args: MeterNoticeArgs) => boolean) =>
	async ({ args }: { args: MeterNoticeArgs }): Promise<void> => {
		if (args.tab !== 'meter') {
			return;
		}

		if (isShown(args)) {
			await screen.findByText(text, undefined, untilLoaded);
		} else {
			await screen.findByTestId(
				'dashboard-section-sec-total-log-size',
				undefined,
				untilLoaded,
			);
			await expect(screen.queryByText(text)).not.toBeInTheDocument();
		}

		if (args.dataState !== 'loading') {
			await waitForPanelsOnScreen();
		}
	};

export const showsMeterBillingNotice = meterNotice(
	/Billing is calculated in UTC/,
	({ billingNotice }) => billingNotice,
);

export const showsMeterBeforeLaunch = meterNotice(
	/Meter module data is accurate only from 22nd August 2025/,
	(args) => isCloudShell(args) && args.timeRange === 'august-2025',
);

export const showsMeterShortWindow = meterNotice(
	/Meter metrics data is aggregated over 1 hour period/,
	({ timeRange }) => timeRange === 'last-30-minutes',
);

export const showsTopLevelOperationsThreshold = async (): Promise<void> => {
	await screen.findByText(
		/SigNoz calculates the RED metrics for a service/,
		undefined,
		untilLoaded,
	);
};
