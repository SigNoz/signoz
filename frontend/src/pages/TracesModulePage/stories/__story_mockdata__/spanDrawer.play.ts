/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	drawerLogsOf,
	drawerUrlSpanOf,
	listsOrdersSpan,
	type TracesArgs,
} from '../TracesModulePage.stories.mocks';
import {
	ORDERS_CHILD_OPERATION,
	ORDERS_OPERATION,
	ORDERS_SPAN_ROWS,
	ordersTraceIds,
	spanOperationAt,
} from './traces';

interface PlayContext {
	args: TracesArgs;
}

interface MountContext extends PlayContext {
	mount: () => Promise<unknown>;
}

/** The page fetches before it renders its rows, which outlasts the 1s default. */
const untilLoaded = { timeout: 15_000 };

/** The card's gap from its row is a few pixels; the panel's offset would push it far past this. */
const MAX_CARD_GAP_PX = 60;

// The quick filters list the same span name, so the row is found by its test
// id; the table renders its rows a few at a time, so it waits for this one.
const findOrdersRow = (): Promise<HTMLElement> =>
	waitFor(async (): Promise<HTMLElement> => {
		const match = screen
			.getAllByTestId(/^traces-table-row-/)
			.find((candidate) => candidate.textContent?.includes(ORDERS_OPERATION));

		await expect(match).toBeDefined();

		return match as HTMLElement;
	}, untilLoaded);

const openDrawer = async (): Promise<HTMLElement> => {
	const row = await findOrdersRow();

	await userEvent.click(within(row).getByText(ORDERS_OPERATION));

	return screen.findByTestId('span-details-drawer');
};

/** The waterfall row of a span the list doesn't show. */
const findChildRow = (drawer: HTMLElement): Promise<HTMLElement> =>
	within(drawer).findByTestId(
		`cell-0-${ordersTraceIds().childSpanId}`,
		undefined,
		untilLoaded,
	);

const openLogsTab = async (): Promise<HTMLElement> => {
	const drawer = await openDrawer();

	await userEvent.click(within(drawer).getByRole('tab', { name: /Logs/ }));

	return drawer;
};

/** Mounts, then opens the Logs tab, unless the list has no span to open it on. */
const mountOnLogsTab = async (
	mount: MountContext['mount'],
	args: TracesArgs,
): Promise<HTMLElement | null> => {
	await mount();

	return listsOrdersSpan(args) ? openLogsTab() : null;
};

export const showsSpanDetails = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!listsOrdersSpan(args)) {
		return;
	}

	const drawer = await openDrawer();

	// The percentage is read off the trace summary.
	if (args.traceSummary === 'found') {
		await expect(
			await within(drawer).findByText(
				/of total exec time/,
				undefined,
				untilLoaded,
			),
		).toBeVisible();
	}
};

export const openSpanDetails = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	await mount();
	await showsSpanDetails({ args });

	// The flame graph is the drawer's first view.
	if (
		listsOrdersSpan(args) &&
		args.traceSummary === 'found' &&
		args.traceSize === 'small'
	) {
		await expect(
			await screen.findByTestId('flamegraph-canvas', undefined, untilLoaded),
		).toBeVisible();
	}
};

export const hoverOrdersRow = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	await mount();

	if (!listsOrdersSpan(args)) {
		return;
	}

	await userEvent.hover(await findOrdersRow());

	await expect(await screen.findByTestId('span-row-open-trace')).toBeVisible();
};

export const showsSpanLogs = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	const drawer = await mountOnLogsTab(mount, args);

	if (!drawer || drawerLogsOf(args) !== 'logs') {
		return;
	}

	await expect(
		(
			await within(drawer).findAllByText(
				/payment provider timed out/,
				undefined,
				untilLoaded,
			)
		)[0],
	).toBeVisible();
};

export const showsTraceOnlyLogs = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	const drawer = await mountOnLogsTab(mount, args);

	if (!drawer || drawerLogsOf(args) !== 'trace-only') {
		return;
	}

	await expect(
		await within(drawer).findByText(
			'No logs found for selected span. View logs for the current trace.',
			undefined,
			untilLoaded,
		),
	).toBeVisible();
};

export const showsNoLogs = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	const drawer = await mountOnLogsTab(mount, args);

	if (!drawer || drawerLogsOf(args) !== 'none') {
		return;
	}

	await expect(
		await within(drawer).findByText(
			'No logs found for this trace.',
			undefined,
			untilLoaded,
		),
	).toBeVisible();
};

export const showsWithoutTraceSummary = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	const drawer = await mountOnLogsTab(mount, args);

	if (!drawer) {
		return;
	}

	if (drawerLogsOf(args) === 'span-empty') {
		await expect(
			await within(drawer).findByText(
				'No logs found for this span.',
				undefined,
				untilLoaded,
			),
		).toBeVisible();
	}

	if (args.traceSummary === 'not found') {
		await expect(
			within(drawer).queryByText(/of total exec time/),
		).not.toBeInTheDocument();
	}
};

export const showsTraceSummaryLoading = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	const drawer = await mountOnLogsTab(mount, args);

	if (!drawer || args.traceSummary !== 'loading') {
		return;
	}

	await expect(
		await screen.findByTestId('open-in-explorer-button'),
	).toHaveAttribute('aria-disabled', 'true');
};

export const showsLogsError = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	const drawer = await mountOnLogsTab(mount, args);

	if (!drawer || drawerLogsOf(args) !== 'error') {
		return;
	}

	await expect(
		await within(drawer).findByText(
			/Something went wrong/,
			undefined,
			untilLoaded,
		),
	).toBeVisible();
};

/** The row under the orders span is the one ArrowDown opens. */
export const stepToNextSpan = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	await mount();

	if (!listsOrdersSpan(args) || args.spans <= ORDERS_SPAN_ROWS) {
		return;
	}

	const drawer = await openDrawer();

	await userEvent.keyboard('{ArrowDown}');
	await expect(
		await within(drawer).findByText(
			spanOperationAt(ORDERS_SPAN_ROWS),
			undefined,
			untilLoaded,
		),
	).toBeVisible();
};

export const showsWaterfallTab = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	await mount();

	// The tabs wait for the span count, and a trace without a summary has no pane.
	if (
		!listsOrdersSpan(args) ||
		args.traceSummary !== 'found' ||
		args.traceWaterfall !== 'loaded'
	) {
		return;
	}

	const drawer = await openDrawer();

	await userEvent.click(
		await within(drawer).findByTestId(
			'span-drawer-trace-view-button-waterfall',
			undefined,
			untilLoaded,
		),
	);
	const childRow = await findChildRow(drawer);
	await expect(childRow).toBeVisible();

	// The card opens beside the row, not where the drawer's panel offsets it.
	await userEvent.hover(childRow);
	const card = await screen.findByTestId(
		'span-hover-card-duration',
		undefined,
		untilLoaded,
	);
	const rowRight = childRow.getBoundingClientRect().right;
	const cardLeft = card.getBoundingClientRect().left;
	await expect(cardLeft).toBeGreaterThanOrEqual(rowRight);
	await expect(cardLeft).toBeLessThan(rowRight + MAX_CARD_GAP_PX);
};

/** A span clicked in the waterfall opens in the details, and ↑/↓ still step from the list row. */
export const clicksSpanInWaterfall = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	await mount();

	if (
		!listsOrdersSpan(args) ||
		args.traceSummary !== 'found' ||
		args.traceWaterfall !== 'loaded'
	) {
		return;
	}

	const drawer = await openDrawer();

	await userEvent.click(
		await within(drawer).findByTestId(
			'span-drawer-trace-view-button-waterfall',
			undefined,
			untilLoaded,
		),
	);
	const childRow = await findChildRow(drawer);
	await userEvent.click(within(childRow).getByText(ORDERS_CHILD_OPERATION));

	const details = within(drawer).getByTestId('span-details-drawer-panel');
	await expect(
		(
			await within(details).findAllByText(
				ORDERS_CHILD_OPERATION,
				undefined,
				untilLoaded,
			)
		)[0],
	).toBeVisible();
	await expect(within(drawer).getByTestId('span-drawer-nav')).toBeVisible();
};

export const showsWaterfallOnly = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	await mount();

	if (
		!listsOrdersSpan(args) ||
		args.traceSummary !== 'found' ||
		args.traceWaterfall !== 'loaded' ||
		args.traceSize === 'small'
	) {
		return;
	}

	const drawer = await openDrawer();

	await expect(
		await within(drawer).findByTestId(
			'span-drawer-trace-view-button-flamegraph',
			undefined,
			untilLoaded,
		),
	).toHaveAttribute('aria-disabled', 'true');
	await expect(await findChildRow(drawer)).toBeVisible();
};

export const showsMissingSpansBanner = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	await mount();

	if (!listsOrdersSpan(args) || args.traceSummary !== 'found') {
		return;
	}

	const pane = await within(await openDrawer()).findByTestId(
		'span-drawer-trace-pane',
		undefined,
		untilLoaded,
	);

	if (!args.missingSpans) {
		// The counts come from the same summary, so the banner would be up by now.
		await within(pane).findByTestId('trace-counts', undefined, untilLoaded);
		await expect(within(pane).queryByTestId('missing-spans-banner')).toBeNull();
		return;
	}

	await expect(
		await within(pane).findByTestId(
			'missing-spans-banner',
			undefined,
			untilLoaded,
		),
	).toBeVisible();
};

/** No row click: the url opens the drawer. */
export const showsUrlSpan = async ({
	mount,
	args,
}: MountContext): Promise<void> => {
	await mount();

	const expected = drawerUrlSpanOf(args);
	if (!expected) {
		return;
	}

	const drawer = await screen.findByTestId(
		'span-details-drawer',
		undefined,
		untilLoaded,
	);

	if (expected === 'loading') {
		await expect(
			await within(drawer).findByTestId(
				'span-drawer-view-full-trace',
				undefined,
				untilLoaded,
			),
		).toBeVisible();
		await expect(
			within(drawer).getByTestId('span-details-skeleton'),
		).toBeVisible();
		await expect(
			within(drawer).queryByTestId('trace-waterfall-error'),
		).not.toBeInTheDocument();
		return;
	}

	if (expected === 'error') {
		await expect(
			await within(drawer).findByTestId(
				'trace-waterfall-error',
				undefined,
				untilLoaded,
			),
		).toBeVisible();
		await expect(
			within(drawer).getByTestId('span-drawer-view-full-trace'),
		).toBeVisible();
		return;
	}

	if (expected === 'not found') {
		await expect(
			await within(drawer).findByTestId('trace-no-data', undefined, untilLoaded),
		).toBeVisible();
		await expect(
			within(drawer).queryByTestId('span-drawer-view-full-trace'),
		).not.toBeInTheDocument();
		return;
	}

	await expect(
		(await within(drawer).findAllByText(expected, undefined, untilLoaded))[0],
	).toBeVisible();

	// Opened from the url, a span the list doesn't show has no list row to step from.
	if (args.drawerUrl === 'list row') {
		await expect(
			await within(drawer).findByTestId('span-drawer-nav', undefined, untilLoaded),
		).toBeVisible();
	}
	if (args.drawerUrl === 'outside the list') {
		await expect(
			within(drawer).queryByTestId('span-drawer-nav'),
		).not.toBeInTheDocument();
	}
};
