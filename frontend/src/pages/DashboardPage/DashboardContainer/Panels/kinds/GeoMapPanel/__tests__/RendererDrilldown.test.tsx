import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { PanelMode } from 'lib/visualization/panels/types';
import type { PanelQueryData } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import { render, screen } from 'tests/test-utils';

import type { PanelInteractions } from '../../../interactions/types';
import {
	dataWith,
	GeoMapPanelRenderer,
	lastMapProps,
	loadBody,
	mapProps,
	renderPanel,
} from './renderGeoMapPanel';

function renderWithDrilldown(
	data: PanelQueryData,
	groupBy: string[],
): jest.MockedFunction<PanelInteractions['renderActions']> {
	const renderActions = jest.fn<
		ReturnType<PanelInteractions['renderActions']>,
		Parameters<PanelInteractions['renderActions']>
	>(() => null);
	render(
		<GeoMapPanelRenderer
			panelId="panel-1"
			panel={
				{
					kind: 'Panel',
					spec: {
						plugin: { kind: 'signoz/GeoMapPanel', spec: {} },
						queries: [
							{
								kind: 'scalar',
								spec: {
									plugin: {
										kind: 'signoz/BuilderQuery',
										spec: {
											name: 'A',
											signal: 'logs',
											groupBy: groupBy.map((name) => ({ name })),
										},
									},
								},
							},
						],
					},
				} as unknown as DashboardtypesPanelDTO
			}
			data={data}
			isFetching={false}
			error={null}
			panelMode={PanelMode.DASHBOARD_VIEW}
			interactions={{ hasActions: () => true, openMenu: jest.fn(), renderActions }}
		/>,
	);
	return renderActions;
}

describe('GeoMapPanelRenderer drilldown', () => {
	beforeAll(loadBody);
	beforeEach(() => mapProps.mockClear());

	it('docks the actions for the clicked location', async () => {
		const renderActions = renderWithDrilldown(
			dataWith(
				['geo.country.iso_code'],
				['A'],
				[
					['US', 120],
					['DE', 80],
				],
			),
			['geo.country.iso_code'],
		);

		await screen.findByTestId('geo-map');
		const props = lastMapProps();
		expect(props.tooltipHint).toBe('Click for more actions');
		const dismiss = jest.fn();
		props.tooltipActions?.({ datum: props.data[1] }, dismiss);

		expect(renderActions).toHaveBeenCalledWith(
			expect.objectContaining({
				queryName: 'A',
				label: 'DE',
				filters: [
					{ filterKey: 'geo.country.iso_code', filterValue: 'DE', operator: '=' },
				],
			}),
			dismiss,
		);
	});

	it('filters on group values exactly as the query returned them', async () => {
		const renderActions = renderWithDrilldown(
			dataWith(
				['geo.country.iso_code', 'service.name'],
				['A'],
				[['DE', 'cart ', 80]],
			),
			['geo.country.iso_code', 'service.name'],
		);

		await screen.findByTestId('geo-map');
		const props = lastMapProps();
		props.tooltipActions?.({ datum: props.data[0] }, jest.fn());

		expect(renderActions).toHaveBeenCalledWith(
			expect.objectContaining({
				filters: expect.arrayContaining([
					{ filterKey: 'service.name', filterValue: 'cart ', operator: '=' },
				]),
			}),
			expect.any(Function),
		);
	});

	it('takes no click on a formula, which has no actions', async () => {
		renderWithDrilldown(dataWith(['geo.country.iso_code'], ['F1'], [['US', 1]]), [
			'geo.country.iso_code',
		]);

		await screen.findByTestId('geo-map');
		expect(lastMapProps().tooltipActions).toBeUndefined();
		expect(lastMapProps().tooltipHint).toBeUndefined();
	});

	it('leaves clicks alone without drilldown', async () => {
		renderPanel(dataWith(['geo.country.iso_code'], ['A'], [['US', 1]]));

		await screen.findByTestId('geo-map');
		expect(lastMapProps().tooltipActions).toBeUndefined();
		expect(lastMapProps().tooltipHint).toBeUndefined();
	});
});
