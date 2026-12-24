import {
	expect,
	test,
	withoutParserNoise,
} from '../../drivers/traces-explorer';

const HOUR_MS = 3_600_000;

/** A one-hour custom range, ending `offsetMs` from the next whole minute, in whole milliseconds as the URL carries them. */
function rangeEndingIn(offsetMs: number): {
	startTime: string;
	endTime: string;
} {
	const end = Math.ceil(Date.now() / 60_000) * 60_000 + offsetMs;
	return { startTime: String(end - HOUR_MS), endTime: String(end) };
}

test.describe('Traces explorer, views', () => {
	test('TC-01 list view renders seeded spans from the real backend', async ({
		traces,
		tracesExplorerSeed: seed,
		noise,
	}) => {
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.waitForRow(seed.rootSpanId);

		await expect(traces.cell(seed.rootSpanId, 'service.name')).toHaveText(
			seed.service,
		);
		await expect(traces.cell(seed.rootSpanId, 'name')).toHaveText('GET /orders');
		await expect(traces.cell(seed.rootSpanId, 'duration_nano')).toHaveText(/ms$/);
		await expect(
			traces.cell(seed.errorSpanId, 'response_status_code'),
		).toHaveText('500');

		expect(withoutParserNoise(noise.errors)).toEqual([]);
		expect(noise.failedResponses).toEqual([]);
	});

	test('TC-02 a list row opens its span drawer, and View full trace opens that span in trace details', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.waitForRow(seed.errorSpanId);

		await traces.openSpanDrawer(seed.errorSpanId);
		await expect(traces.spanDrawerTraceId()).toHaveText(seed.traceId);

		await traces.openFullTrace(seed.traceId, seed.errorSpanId);

		await expect(traces.traceDetailsRow(seed.errorSpanId)).toBeVisible();
	});

	test('TC-03 trace view lists the seeded trace with its span count', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.switchView('trace');

		await traces.waitForRow(seed.traceId);
		await expect(traces.table('trace')).toBeVisible();
		await expect(traces.cell(seed.traceId, 'span_count')).toHaveText(
			String(seed.traceSpanCount),
		);
		await expect(traces.cell(seed.traceId, 'service.name')).toHaveText(
			seed.service,
		);
	});

	test('TC-04 time series view draws a chart for the filter', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.switchView('timeseries');

		await expect(traces.timeSeriesGraph()).toBeVisible();
		await expect(traces.timeSeriesCanvas()).toBeVisible({
			timeout: 30_000,
		});
	});

	test('TC-05 table view shows the aggregated count', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.switchView('table');

		await expect(traces.tableCell(String(seed.spanCount))).toBeVisible({
			timeout: 30_000,
		});
	});

	test('TC-06 the chosen view survives a reload', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.switchView('table');
		await traces.reload();

		await expect(traces.viewButton('table')).toHaveAttribute(
			'aria-pressed',
			'true',
		);
		await expect(traces.tableView()).toBeVisible();
	});

	test('TC-07 a deep-linked selectedExplorerView does not override a later view switch', async ({
		traces,
	}) => {
		// `getExplorerViewFromUrl` (utils/explorerUtils.ts) prefers
		// `selectedExplorerView` over `panelTypes`, and a view switch rewrites only
		// `panelTypes`, so the stale param wins on reload.
		test.fail(true, 'selectedExplorerView outranks panelTypes after a switch');

		await traces.goto({ selectedExplorerView: 'list' });
		await traces.switchView('table');
		await traces.reload();

		await expect(traces.viewButton('table')).toHaveAttribute(
			'aria-pressed',
			'true',
		);
	});

	test('TC-08 the traces quick-filter rail offers the seeded service and narrows the list', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		await traces.goto();
		await traces.pickOnly('service.name', seed.service);

		await traces.waitForRow(seed.rootSpanId);
		await expect(async () => {
			const services = await traces.rowServices().allInnerTexts();
			expect(services.length).toBeGreaterThan(0);
			expect(new Set(services)).toEqual(new Set([seed.service]));
		}).toPass();
	});
	test("TC-09 the span drawer shows the span's trace as a flame graph and a waterfall", async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.waitForRow(seed.errorSpanId);
		await traces.openSpanDrawer(seed.errorSpanId);

		await expect(traces.spanDrawerViewButton('flamegraph')).toHaveAttribute(
			'aria-pressed',
			'true',
		);
		await expect(traces.spanDrawerFlamegraph()).toBeVisible();

		await traces.spanDrawerViewButton('waterfall').click();

		await expect(traces.spanDrawerTraceRow(seed.rootSpanId)).toBeVisible();
		await expect(traces.spanDrawerTraceRow(seed.dbSpanId)).toBeVisible();
		await expect(traces.spanDrawerTraceRow(seed.errorSpanId)).toBeVisible();
	});

	test('TC-10 the span drawer reopens on its span after a reload in a relative time range', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.waitForRow(seed.errorSpanId);
		await traces.openSpanDrawer(seed.errorSpanId);

		await traces.reload();

		await expect(traces.spanDrawerDetails()).toContainText(seed.errorSpanId);
		await expect(traces.spanDrawerTraceId()).toHaveText(seed.traceId);
		expect(traces.urlParam('spanId')).toBe(seed.errorSpanId);
		expect(traces.urlParam('relativeTime')).toBe('15m');
	});

	test('TC-11 the span drawer reopens on its span after a reload in a custom time range', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		const range = rangeEndingIn(0);
		await traces.goto(range);
		await traces.filterService(seed.service);
		await traces.waitForRow(seed.errorSpanId);
		await traces.openSpanDrawer(seed.errorSpanId);

		await traces.reload();

		await expect(traces.spanDrawerDetails()).toContainText(seed.errorSpanId);
		await expect(traces.spanDrawerTraceId()).toHaveText(seed.traceId);
		expect(traces.urlParam('spanId')).toBe(seed.errorSpanId);
		expect(traces.urlParam('startTime')).toBe(range.startTime);
		expect(traces.urlParam('endTime')).toBe(range.endTime);
		expect(traces.urlParam('relativeTime')).toBeNull();
	});

	test('TC-12 a span link opens its span from a custom time range that leaves it out of the list', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.waitForRow(seed.errorSpanId);

		const range = rangeEndingIn(-2 * HOUR_MS);
		await traces.goto({
			...range,
			traceId: seed.traceId,
			spanId: seed.errorSpanId,
		});

		await expect(traces.spanDrawerDetails()).toContainText(seed.errorSpanId);
		await expect(traces.spanDrawerTraceId()).toHaveText(seed.traceId);
		await expect(traces.row(seed.errorSpanId)).toHaveCount(0);
		expect(traces.urlParam('spanId')).toBe(seed.errorSpanId);
	});
});
