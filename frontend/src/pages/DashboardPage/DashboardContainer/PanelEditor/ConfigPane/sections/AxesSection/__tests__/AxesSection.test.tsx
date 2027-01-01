import type { ComponentProps } from 'react';
import { DashboardtypesHeatmapYScaleDTO } from 'api/generated/services/sigNoz.schemas';
import { secondaryAxisOf } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/__tests__/fixtures';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import AxesSection from '../AxesSection';
import {
	ADD_AXIS_BLOCKED_HINT,
	NO_SERIES_KEYS_HINT,
	SAME_UNIT_LABEL_HINT,
} from '../options';

type AxesSectionProps = ComponentProps<typeof AxesSection>;

/** Renders the section over `value` with only the props a test is about. */
function setup(
	controls: AxesSectionProps['controls'],
	props: Partial<Omit<AxesSectionProps, 'controls' | 'onChange'>> = {},
): {
	user: ReturnType<typeof userEvent.setup>;
	onChange: jest.MockedFunction<AxesSectionProps['onChange']>;
} {
	const onChange = jest.fn() as jest.MockedFunction<
		AxesSectionProps['onChange']
	>;
	render(
		<AxesSection
			value={undefined}
			{...props}
			controls={controls}
			onChange={onChange}
		/>,
	);
	return { user: userEvent.setup(NO_DELAY_USER_EVENT), onChange };
}

describe('AxesSection', () => {
	it('renders soft bounds and the log-scale switch when both controls are enabled', () => {
		setup({ minMax: true, logScale: true });

		expect(screen.getByTestId('panel-editor-v2-soft-min')).toBeInTheDocument();
		expect(screen.getByTestId('panel-editor-v2-soft-max')).toBeInTheDocument();
		expect(screen.getByTestId('panel-editor-v2-log-scale')).toBeInTheDocument();
	});

	it('hides the soft bounds when minMax is off', () => {
		setup({ logScale: true });

		expect(
			screen.queryByTestId('panel-editor-v2-soft-min'),
		).not.toBeInTheDocument();
		expect(screen.getByTestId('panel-editor-v2-log-scale')).toBeInTheDocument();
	});

	it('writes a numeric soft min through onChange', async () => {
		const { user, onChange } = setup({ minMax: true });

		await user.type(screen.getByTestId('panel-editor-v2-soft-min'), '5');

		expect(onChange).toHaveBeenCalledWith({ softMin: 5 });
	});

	it('clears a soft bound to null when the field is emptied', async () => {
		const { user, onChange } = setup(
			{ minMax: true },
			{ value: { softMax: 100 } },
		);

		await user.clear(screen.getByTestId('panel-editor-v2-soft-max'));

		expect(onChange).toHaveBeenCalledWith({ softMax: null });
	});

	it('offers the bucket-axis scale instead of the soft bounds when y is on', () => {
		setup({ y: true });

		expect(screen.getByTestId('panel-editor-v2-y-scale')).toBeInTheDocument();
		expect(
			screen.queryByTestId('panel-editor-v2-soft-min'),
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('panel-editor-v2-log-scale'),
		).not.toBeInTheDocument();
	});

	it('offers every bucket-axis scale, symmetric log included', async () => {
		const { user, onChange } = setup({ y: true });

		['auto', 'linear', 'log', 'symlog'].forEach((scale) =>
			expect(
				screen.getByTestId(`panel-editor-v2-y-scale-${scale}`),
			).toBeInTheDocument(),
		);

		await user.click(screen.getByTestId('panel-editor-v2-y-scale-symlog'));

		expect(onChange).toHaveBeenCalledWith({
			y: { scale: DashboardtypesHeatmapYScaleDTO.symlog },
		});
	});

	it('shows the help for the scale the spec asks for', () => {
		setup(
			{ y: true },
			{ value: { y: { scale: DashboardtypesHeatmapYScaleDTO.symlog } } },
		);

		expect(screen.getByText(/Log on both sides of zero/)).toBeInTheDocument();
	});

	it('toggles the logarithmic scale through onChange', async () => {
		const { user, onChange } = setup(
			{ logScale: true },
			{ value: { isLogScale: false } },
		);

		await user.click(screen.getByTestId('panel-editor-v2-log-scale-log'));

		expect(onChange).toHaveBeenCalledWith({ isLogScale: true });
	});

	it('flags a soft min above the soft max', () => {
		setup({ minMax: true }, { value: { softMin: 23, softMax: 12 } });

		expect(
			screen.getByText("Min can't be greater than Max."),
		).toBeInTheDocument();
		expect(
			screen.queryByText(/The axis always shows at least this range/),
		).not.toBeInTheDocument();
	});

	it('writes the primary axis side', async () => {
		const { user, onChange } = setup({ side: true }, { value: { softMin: 0 } });

		await user.click(
			screen.getByTestId('panel-editor-v2-axis-side-button-right'),
		);

		expect(onChange).toHaveBeenCalledWith({ softMin: 0, side: 'right' });
	});

	it('adds a secondary axis on the right and opens it', async () => {
		const onEditAxis = jest.fn() as jest.MockedFunction<(id: string) => void>;
		const { user, onChange } = setup(
			{ secondary: true },
			{ value: {}, valueColumnKeys: ['A', 'B'], onEditAxis },
		);
		expect(screen.queryByTestId('primary-axis-view-0')).not.toBeInTheDocument();

		await user.click(screen.getByTestId('panel-editor-v2-add-axis'));

		const added = onChange.mock.calls[0][0].secondary?.[0];
		expect(added).toMatchObject({
			side: 'right',
			stack: 'none',
			series: [],
		});
		expect(added?.id).not.toBe('');
		expect(onEditAxis).toHaveBeenCalledWith(added?.id);
	});

	it('removes a secondary axis from its card', async () => {
		const { user, onChange } = setup(
			{ secondary: true },
			{ value: { secondary: [secondaryAxisOf({ id: 'a', series: [] })] } },
		);

		await user.click(screen.getByTestId('secondary-axis-remove-0'));

		expect(onChange).toHaveBeenLastCalledWith({ secondary: [] });
	});

	it('collapses the primary axis to a card once there is a secondary axis', async () => {
		const onEditAxis = jest.fn() as jest.MockedFunction<(id: string) => void>;
		const { user } = setup(
			{ minMax: true, side: true, secondary: true },
			{
				value: {
					label: 'Traffic',
					secondary: [secondaryAxisOf({ id: 'a', series: ['B'] })],
				},
				valueColumnKeys: ['A', 'B'],
				yAxisUnit: 'ms',
				onEditAxis,
			},
		);

		const card = screen.getByTestId('primary-axis-view-0');
		expect(card).toHaveTextContent('Traffic · ms');
		expect(card).toHaveTextContent('Left · A');
		expect(screen.queryByTestId('primary-axis-remove-0')).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('panel-editor-v2-soft-min'),
		).not.toBeInTheDocument();

		await user.click(screen.getByTestId('primary-axis-edit-0'));
		expect(onEditAxis).toHaveBeenCalledWith(PRIMARY_AXIS_ID);
	});

	it('summarises each saved axis by side and series', () => {
		setup(
			{ secondary: true },
			{
				value: {
					secondary: [
						secondaryAxisOf({ id: 'a', series: ['A'] }),
						secondaryAxisOf({ id: 'b', series: [] }),
					],
				},
				valueColumnKeys: ['A', 'B'],
			},
		);

		expect(screen.getByTestId('secondary-axis-view-1')).toHaveTextContent(
			'Right · no series',
		);
		expect(screen.getByTestId('secondary-axis-view-0')).toHaveTextContent('A');
	});

	it.each([
		{
			name: 'the primary axis has no series',
			keys: ['A'],
			reason: ADD_AXIS_BLOCKED_HINT,
		},
		{
			name: 'the primary axis is down to its last series',
			keys: ['A', 'B'],
			reason: ADD_AXIS_BLOCKED_HINT,
		},
		{
			name: 'the series keys are unknown',
			keys: [],
			reason: NO_SERIES_KEYS_HINT,
		},
	])(
		'blocks adding an axis and says why when $name',
		async ({ keys, reason }) => {
			const { user, onChange } = setup(
				{ secondary: true },
				{
					value: { secondary: [secondaryAxisOf({ id: 'a', series: ['A'] })] },
					valueColumnKeys: keys,
				},
			);

			expect(screen.queryByText(reason)).not.toBeInTheDocument();
			await user.click(screen.getByTestId('panel-editor-v2-add-axis'));

			expect(onChange).not.toHaveBeenCalled();
			expect((await screen.findAllByText(reason)).length).toBeGreaterThan(0);
		},
	);

	it('adds an axis while the primary axis has a series to spare', async () => {
		const { user, onChange } = setup(
			{ secondary: true },
			{
				value: { secondary: [secondaryAxisOf({ id: 'a', series: ['A'] })] },
				valueColumnKeys: ['A', 'B', 'C'],
			},
		);

		expect(screen.queryByText(ADD_AXIS_BLOCKED_HINT)).not.toBeInTheDocument();
		await user.click(screen.getByTestId('panel-editor-v2-add-axis'));

		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it('asks for labels when two axes share a unit', () => {
		setup(
			{ secondary: true },
			{
				value: {
					secondary: [secondaryAxisOf({ id: 'a', unit: 'ms', series: [] })],
				},
				yAxisUnit: 'ms',
			},
		);

		expect(screen.getByText(SAME_UNIT_LABEL_HINT)).toBeInTheDocument();
	});
});
