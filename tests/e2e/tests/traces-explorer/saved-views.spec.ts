import { expect, test } from '../../drivers/traces-explorer';

test.describe('Traces explorer, saved views', () => {
	test('TC-01 a view saved from the explorer appears in the views list', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		const name = `${seed.stamp}-tbl`;
		await traces.goto();
		await traces.filterService(seed.service);
		await traces.switchView('table');
		await traces.views.saveAs(name);

		await expect(traces.toast('View created')).toBeVisible();
		expect(traces.urlParam('viewKey')).toBeTruthy();

		await traces.views.search(name);
		await expect(traces.views.row(name)).toBeVisible();
	});

	test('TC-02 opening a saved view restores its query and panel', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		const name = `${seed.stamp}-open`;
		await traces.views.create(name, {
			expression: `service.name = '${seed.service}'`,
			panelType: 'trace',
		});

		await traces.goto();
		await traces.views.pick(name);

		await expect(async () => {
			expect(traces.panelType()).toBe('trace');
		}).toPass();
		await traces.search.expectContains(seed.service);
		await traces.waitForRow(seed.traceId);
	});

	test('TC-03 updating a loaded view persists the new query', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		const name = `${seed.stamp}-upd`;
		const next = `service.name = '${seed.service}' AND name = 'GET /orders'`;
		await traces.views.create(name, {
			expression: `service.name = '${seed.service}'`,
		});

		await traces.goto();
		await traces.views.pick(name);
		await traces.search.apply(next);
		await traces.views.update();

		await expect(traces.toast('View updated')).toBeVisible();
		const stored = (await traces.views.list()).find(
			(view) => view.spec.displayName === name,
		);
		expect(JSON.stringify(stored?.spec.queries)).toContain(
			"name = 'GET /orders'",
		);

		await traces.reload();
		await traces.search.expectContains("name = 'GET /orders'");
	});

	test('TC-04 rename and delete in the views list persist through the API', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		const before = `${seed.stamp}-ren-a`;
		const after = `${seed.stamp}-ren-b`;
		await traces.views.create(before, {
			expression: `service.name = '${seed.service}'`,
		});

		await traces.goto();
		await traces.views.search(seed.stamp);
		await traces.views.rename(before, after);

		await traces.reload();
		await traces.views.search(seed.stamp);
		await expect(traces.views.row(after)).toBeVisible();
		await expect(traces.views.row(before)).toHaveCount(0);

		await traces.views.pick(after);
		await traces.search.expectContains(seed.service);

		await traces.views.search(after);
		await traces.views.remove(after);

		await traces.reload();
		await traces.views.search(after);
		await expect(traces.views.row(after)).toHaveCount(0);
		expect(
			(await traces.views.list()).map((view) => view.spec.displayName),
		).not.toContain(after);
	});

	test('TC-05 clearing a loaded view resets the explorer', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		const name = `${seed.stamp}-clr`;
		await traces.views.create(name, {
			expression: `service.name = '${seed.service}'`,
			panelType: 'table',
		});

		await traces.goto();
		await traces.views.pick(name);
		await traces.views.clear();

		expect(traces.urlParam('viewKey')).toBeNull();
		await expect(traces.viewButton('list')).toHaveAttribute(
			'aria-pressed',
			'true',
		);
		await traces.search.expectExpression('');
	});

	test('TC-06 a span link with no query keeps its drawer open while the last used view restores', async ({
		traces,
		tracesExplorerSeed: seed,
	}) => {
		const name = `${seed.stamp}-last`;
		await traces.views.create(name, {
			expression: `service.name = '${seed.service}'`,
		});
		await traces.goto();
		await traces.views.pick(name);

		await traces.goto({ traceId: seed.traceId, spanId: seed.errorSpanId });

		await expect(async () => {
			expect(traces.urlParam('viewKey')).toBeTruthy();
		}).toPass();
		await expect(traces.views.current()).toContainText(name);
		await expect(traces.spanDrawerTraceId()).toHaveText(seed.traceId);
		expect(traces.urlParam('spanId')).toBe(seed.errorSpanId);
	});
});
