import {
	DashboardtypesPanelKindDTO,
	type DashboardtypesPanelDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
} from 'api/generated/services/sigNoz.schemas';
import { PanelMode } from 'lib/visualization/panels/types';
import { getPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/registry';
import type { RenderableQueryPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelDefinition';
import type { PanelPin } from 'pages/DashboardPage/DashboardContainer/Panels/types/rendererProps';
import { render } from 'tests/test-utils';

import PreviewPane from '../PreviewPane';

const mockPanelBodyProps = jest.fn() as jest.MockedFunction<
	(props: { onPinChange?: (pin: PanelPin | null) => void }) => void
>;

jest.mock(
	'pages/DashboardPage/DashboardContainer/PanelsAndSectionsLayout/Panel/PanelBody/PanelBody',
	() => ({
		__esModule: true,
		default: (props: { onPinChange?: (pin: PanelPin | null) => void }): null => {
			mockPanelBodyProps(props);
			return null;
		},
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/PanelsAndSectionsLayout/Panel/PanelHeader/PanelHeader',
	() => ({
		__esModule: true,
		default: (): null => null,
	}),
);

const PANEL: DashboardtypesPanelDTO = {
	kind: DashboardtypesPanelKindDTO.Panel,
	spec: {
		display: { name: 'P99 latency' },
		plugin: { kind: TimeSeriesKind['signoz/TimeSeriesPanel'], spec: {} },
		queries: [],
	},
};

function timeSeriesDefinition(): RenderableQueryPanelDefinition {
	const definition = getPanelDefinition('signoz/TimeSeriesPanel');
	if (definition.mode !== 'query') {
		throw new Error('time series is a query panel');
	}
	return definition;
}

describe('PreviewPane — pin change', () => {
	it('hands the body the pin handler', () => {
		const onPinChange = jest.fn() as jest.MockedFunction<
			(pin: PanelPin | null) => void
		>;
		render(
			<PreviewPane
				mode="query"
				panelId="p-latency"
				panel={PANEL}
				panelDefinition={timeSeriesDefinition()}
				data={{ response: undefined, requestPayload: undefined, legendMap: {} }}
				isFetching={false}
				error={null}
				refetch={jest.fn()}
				onDragSelect={jest.fn()}
				panelMode={PanelMode.STANDALONE_VIEW}
				onPinChange={onPinChange}
				hideHeader
			/>,
		);

		expect(mockPanelBodyProps.mock.lastCall?.[0].onPinChange).toBe(onPinChange);
	});
});
