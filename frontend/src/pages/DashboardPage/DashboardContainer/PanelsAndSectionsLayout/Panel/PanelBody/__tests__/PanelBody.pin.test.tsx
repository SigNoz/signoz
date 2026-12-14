import {
	DashboardtypesPanelKindDTO,
	type DashboardtypesPanelDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesBuilderQuerySpecDTOKind as BuilderQueryKind,
	MetrictypesSpaceAggregationDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import type {
	AnyPanelInteractionProps,
	PanelPin,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/interactions';
import type { BaseRendererProps } from 'pages/DashboardPage/DashboardContainer/Panels/types/rendererProps';
import { render } from 'tests/test-utils';

import PanelBody from '../PanelBody';

type RendererProps = BaseRendererProps & AnyPanelInteractionProps;

const PANEL: DashboardtypesPanelDTO = {
	kind: DashboardtypesPanelKindDTO.Panel,
	spec: {
		display: { name: 'P99 latency' },
		plugin: { kind: TimeSeriesKind['signoz/TimeSeriesPanel'], spec: {} },
		queries: [
			{
				kind: Querybuildertypesv5RequestTypeDTO.time_series,
				spec: {
					plugin: {
						kind: BuilderQueryKind['signoz/BuilderQuery'],
						spec: {
							name: 'A',
							signal: MetricSignal.metrics,
							aggregations: [
								{
									metricName: 'http.server.request.duration',
									spaceAggregation: MetrictypesSpaceAggregationDTO.p99,
								},
							],
						},
					},
				},
			},
		],
	},
};

describe('PanelBody — pin change', () => {
	it("hands the renderer the host's pin handler", () => {
		const rendererProps = jest.fn() as jest.MockedFunction<
			(props: RendererProps) => void
		>;
		const onPinChange = jest.fn() as jest.MockedFunction<
			(pin: PanelPin | null) => void
		>;
		render(
			<PanelBody
				Renderer={(props: RendererProps): null => {
					rendererProps(props);
					return null;
				}}
				panel={PANEL}
				panelId="p-latency"
				data={{ response: undefined, requestPayload: undefined, legendMap: {} }}
				isFetching={false}
				error={null}
				refetch={jest.fn()}
				onDragSelect={jest.fn()}
				onPinChange={onPinChange}
			/>,
		);

		expect(rendererProps.mock.lastCall?.[0].onPinChange).toBe(onPinChange);
	});
});
