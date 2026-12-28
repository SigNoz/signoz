import {
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesPieChartPanelSpecDTOKind as PieChartPluginKind,
} from 'api/generated/services/sigNoz.schemas';
import type { PieChartProps } from 'lib/visualization/charts/types';
import { PanelMode } from 'lib/visualization/panels/types';
import { render } from 'tests/test-utils';

import type { PanelOfKind } from '../../../types/rendererProps';
import {
	groupColumn,
	scalarResponse,
	valueColumn,
} from '../../TopListPanel/__tests__/fixtures';
import PiePanelRenderer from '../Renderer';

const PANEL: PanelOfKind<'signoz/PieChartPanel'> = {
	kind: DashboardtypesPanelKindDTO.Panel,
	spec: {
		display: { name: 'Requests by service' },
		plugin: { kind: PieChartPluginKind['signoz/PieChartPanel'], spec: {} },
		queries: [],
	},
};

const mockPie = jest.fn();
jest.mock('lib/visualization/charts/Pie/Pie', () => ({
	__esModule: true,
	default: (props: PieChartProps): null => {
		mockPie(props);
		return null;
	},
}));

const pieProps = (queryName: string): PieChartProps => {
	render(
		<PiePanelRenderer
			panelId="panel-1"
			panel={PANEL}
			data={{
				response: scalarResponse([
					{
						queryName,
						columns: [
							groupColumn('service.name'),
							valueColumn('__result', 0, queryName),
						],
						data: [['checkout', 50]],
					},
				]),
				requestPayload: undefined,
				legendMap: {},
			}}
			isFetching={false}
			error={null}
			panelMode={PanelMode.DASHBOARD_VIEW}
			interactions={{
				hasActions: ({ queryName: clicked }) => clicked === 'A',
				openMenu: jest.fn(),
				renderActions: jest.fn(),
			}}
		/>,
	);
	return mockPie.mock.calls.at(-1)?.[0];
};

describe('PiePanelRenderer drilldown', () => {
	it('docks actions on a builder query', () => {
		expect(pieProps('A').tooltipActions).toBeInstanceOf(Function);
	});

	it('tells a formula slice from a query slice beside it', () => {
		const { hasActions } = pieProps('A');
		const slice = { label: 'checkout', value: 50, color: '#aa0000' };

		expect(hasActions?.({ ...slice, queryName: 'A' })).toBe(true);
		expect(hasActions?.({ ...slice, queryName: 'F1' })).toBe(false);
	});

	it('takes no click on a formula, which has no actions', () => {
		const props = pieProps('F1');
		expect(props.tooltipActions).toBeUndefined();
		expect(props.onSliceClick).toBeUndefined();
	});
});
