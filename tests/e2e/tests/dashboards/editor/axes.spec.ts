import { comboboxAt } from '../../../drivers/combobox';
import {
	expect,
	PanelKind,
	PATH,
	QueryRange,
	ramp,
	Section,
	SINGLE_PANEL_ID,
	singlePanelDashboard,
	test,
} from '../../../drivers/panel-config';

// Scope: the Axes section's primary side and secondary axis list, saved from
// the editor, read back from the stored spec and drawn after a reload.

const SERIES = QueryRange.timeSeries([
	{ labels: { 'service.name': 'adservice' }, points: ramp(24, 10, 80) },
	{ labels: { 'service.name': 'cartservice' }, points: ramp(24, 20, 60) },
]);

test.describe('Dashboards — editor axes', () => {
	test('TC-01 a secondary axis and a right-hand primary axis persist and render', async ({
		authedPage: page,
		dashboards,
		queryRange,
		editor,
		panels,
		config,
	}) => {
		await queryRange.respond(SERIES);
		// Both series come from query A and move to the secondary axis; the
		// threshold keeps the primary axis drawn.
		const id = await dashboards.seedAndEdit(
			singlePanelDashboard({
				kind: PanelKind.TimeSeries,
				pluginSpec: { thresholds: [{ value: 50, color: '#F1575F' }] },
			}),
			SINGLE_PANEL_ID,
		);

		await editor.section.expand(Section.axes);
		await config.axes.addButton().click();
		const axis = config.axes.row(0);
		await expect(config.axes.pane()).toBeVisible();
		await axis.label().fill('Latency');
		await axis.softMax().fill('95');
		await comboboxAt(page, axis.series()).pick('A');
		await config.axes.save().click();
		await expect(config.axes.pane()).toBeHidden();
		await expect(axis.view()).toContainText('Latency');
		await expect(axis.view()).toContainText('Right · A');

		await config.axes.primaryEdit().click();
		await config.axes.primarySide('right').click();
		await config.axes.save().click();
		await expect(config.axes.primaryView()).toContainText('Right');
		await editor.save();
		await page.waitForURL(PATH.onDashboard(id));

		const { plugin } = await config.saved(id);
		expect(plugin.axes).toMatchObject({ side: 'right' });
		expect(plugin.axes?.secondary).toHaveLength(1);
		expect(plugin.axes?.secondary?.[0]).toMatchObject({
			label: 'Latency',
			side: 'right',
			softMax: 95,
			series: ['A'],
		});
		expect(plugin.axes?.secondary?.[0].id).not.toBe('');

		const target = panels.panel(SINGLE_PANEL_ID);
		const expectTwoYAxes = async (): Promise<void> => {
			await target.waitRendered(PanelKind.TimeSeries);
			// uPlot draws one `.u-axis` per axis: x, the primary y and the secondary y.
			await expect(target.root().locator('.u-axis')).toHaveCount(3);
		};
		await expectTwoYAxes();

		await dashboards.reload();
		await expectTwoYAxes();
	});

	test('TC-02 removing the only secondary axis leaves none in the saved spec', async ({
		dashboards,
		editor,
		config,
	}) => {
		const id = await dashboards.seedAndEdit(
			singlePanelDashboard({
				kind: PanelKind.TimeSeries,
				pluginSpec: {
					axes: { secondary: [{ id: 'lat', unit: 'ms', series: ['A'] }] },
					thresholds: [{ value: 5, color: '#F1575F', axisId: 'lat' }],
				},
			}),
			SINGLE_PANEL_ID,
		);

		await editor.section.expand(Section.axes);
		await config.axes.row(0).remove().click();
		await editor.save();

		const { plugin } = await config.saved(id);
		// The editor drops an empty list, so the stored spec reads back null.
		expect(plugin.axes?.secondary).toBeNull();
		// The threshold that pointed at the removed axis falls back to the primary axis.
		expect(plugin.thresholds?.[0]).not.toMatchObject({ axisId: 'lat' });
	});
});
