import { useState } from 'react';
import { toast } from '@signozhq/ui/toast';
import {
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	type DashboardtypesPanelSpecDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	type SectionConfig,
	SectionKind,
	ThresholdVariant,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import {
	axesOf,
	secondaryAxisOf,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/__tests__/fixtures';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { queriesNamed } from '../../__tests__/fixtures';
import SectionSlot from '../SectionSlot';

jest.mock('@signozhq/ui/toast', () => ({ toast: { info: jest.fn() } }));

const THRESHOLDS_CONFIG: SectionConfig = {
	kind: SectionKind.Thresholds,
	controls: { variant: ThresholdVariant.LABEL },
};

function makeSpec(thresholds: unknown[] = []): DashboardtypesPanelSpecDTO {
	return {
		display: { name: 'CPU' },
		plugin: { kind: 'signoz/TimeSeriesPanel', spec: { thresholds } },
		queries: [],
	} as unknown as DashboardtypesPanelSpecDTO;
}

// Stateful harness so onChange feeds back into the spec (as ConfigPane owns it).
function Harness({ initial = [] }: { initial?: unknown[] } = {}): JSX.Element {
	const [savedSpec] = useState(() => makeSpec(initial));
	const [spec, setSpec] = useState<DashboardtypesPanelSpecDTO>(savedSpec);
	return (
		<SectionSlot
			config={THRESHOLDS_CONFIG}
			spec={spec}
			savedSpec={savedSpec}
			defaults={{}}
			onChangeSpec={setSpec}
		/>
	);
}

describe('SectionSlot header action', () => {
	it('shows the header "+" while the section is collapsed', () => {
		render(<Harness />);

		// Collapsed: body (inline add) hidden, but the header quick-add is available.
		expect(
			screen.queryByTestId('panel-editor-v2-add-threshold'),
		).not.toBeInTheDocument();
		expect(
			screen.getByTestId('panel-editor-v2-add-threshold-header'),
		).toBeInTheDocument();
	});

	it('starts expanded when the section already has items', () => {
		render(
			<Harness initial={[{ value: 80, color: '#F5B225', label: 'High' }]} />,
		);

		// Body is shown on mount (no header click needed) because content exists.
		expect(
			screen.getByTestId('panel-editor-v2-add-threshold'),
		).toBeInTheDocument();
		expect(screen.getByText('High')).toBeInTheDocument();
	});

	it('expands the section and adds a threshold when the header "+" is clicked', async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.click(screen.getByTestId('panel-editor-v2-add-threshold-header'));

		// Expanded, with a fresh row opened in edit mode.
		expect(
			screen.getByTestId('panel-editor-v2-add-threshold'),
		).toBeInTheDocument();
		expect(screen.getByTestId('threshold-value-0')).toBeInTheDocument();
	});
});

describe('SectionSlot changed marker', () => {
	it('shows no marker when the section matches the saved spec', () => {
		render(
			<Harness initial={[{ value: 80, color: '#F5B225', label: 'High' }]} />,
		);

		expect(screen.queryByTestId('config-changed-dot')).not.toBeInTheDocument();
	});

	it('marks a section edited since the last save', async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.click(screen.getByTestId('panel-editor-v2-add-threshold-header'));

		expect(screen.getByTestId('config-changed-dot')).toBeInTheDocument();
	});

	it('treats an unset saved slice and an explicit empty one as unchanged', () => {
		const savedSpec = {
			display: { name: 'CPU' },
			plugin: { kind: 'signoz/TimeSeriesPanel', spec: {} },
			queries: [],
		} as unknown as DashboardtypesPanelSpecDTO;
		const spec = {
			...savedSpec,
			plugin: {
				kind: 'signoz/TimeSeriesPanel',
				spec: { formatting: { unit: '' } },
			},
		} as unknown as DashboardtypesPanelSpecDTO;

		render(
			<SectionSlot
				config={{ kind: SectionKind.Formatting, controls: { decimals: true } }}
				spec={spec}
				savedSpec={savedSpec}
				defaults={{}}
				onChangeSpec={jest.fn()}
			/>,
		);

		expect(screen.queryByTestId('config-changed-dot')).not.toBeInTheDocument();
	});
});

describe('SectionSlot New tag', () => {
	it.each([
		{ names: ['A'], tags: 0 },
		{ names: ['A', 'B'], tags: 1 },
	])(
		'tags Chart appearance $tags times for queries $names',
		({ names, tags }) => {
			const spec: DashboardtypesPanelSpecDTO = {
				display: { name: 'CPU' },
				queries: queriesNamed(...names),
				plugin: { kind: TimeSeriesKind['signoz/TimeSeriesPanel'], spec: {} },
			};
			render(
				<SectionSlot
					config={{
						kind: SectionKind.ChartAppearance,
						controls: { queries: { canStack: false } },
					}}
					spec={spec}
					savedSpec={spec}
					defaults={{}}
					onChangeSpec={jest.fn()}
				/>,
			);

			expect(screen.queryAllByText('New')).toHaveLength(tags);
		},
	);

	it('tags the secondary axes, not the whole Axes section', () => {
		const spec: DashboardtypesPanelSpecDTO = {
			display: { name: 'CPU' },
			queries: queriesNamed('A', 'B'),
			plugin: { kind: TimeSeriesKind['signoz/TimeSeriesPanel'], spec: {} },
		};
		render(
			<SectionSlot
				config={{ kind: SectionKind.Axes, controls: { secondary: true } }}
				spec={spec}
				savedSpec={spec}
				defaults={{}}
				defaultOpen
				onChangeSpec={jest.fn()}
			/>,
		);

		expect(screen.getAllByText('New')).toHaveLength(1);
		expect(screen.getByTestId('config-section-axes')).not.toHaveTextContent(
			'New',
		);
	});
});

describe('SectionSlot axis removal', () => {
	it.each([
		{ primaryUnit: 'reqps', outcome: 'dropped', calls: 1 },
		{ primaryUnit: 's', outcome: 'moved', calls: 0 },
	])(
		'toasts $calls times when the threshold is $outcome',
		async ({ primaryUnit, calls }) => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			const spec: DashboardtypesPanelSpecDTO = {
				display: { name: 'CPU' },
				queries: [],
				plugin: {
					kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
					spec: {
						formatting: { unit: primaryUnit },
						axes: axesOf({ secondary: [secondaryAxisOf({ id: 'lat', unit: 'ms' })] }),
						thresholds: [{ value: 500, color: '#F5B225', axisId: 'lat' }],
					},
				},
			};
			render(
				<SectionSlot
					config={{ kind: SectionKind.Axes, controls: { secondary: true } }}
					spec={spec}
					savedSpec={spec}
					defaults={{}}
					defaultOpen
					onChangeSpec={jest.fn()}
				/>,
			);

			await user.click(screen.getByTestId('secondary-axis-remove-0'));

			expect(toast.info).toHaveBeenCalledTimes(calls);
		},
	);
});
