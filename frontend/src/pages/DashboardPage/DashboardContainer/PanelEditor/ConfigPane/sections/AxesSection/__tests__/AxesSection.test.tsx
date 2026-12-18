import { type ComponentProps, useState } from 'react';
import {
	type DashboardtypesAxesDTO,
	DashboardtypesHeatmapYScaleDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesPrecisionOptionDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import AxesSection from '../AxesSection';
import { SAME_UNIT_LABEL_HINT } from '../options';

type AxesSectionOnChange = ComponentProps<typeof AxesSection>['onChange'];

describe('AxesSection', () => {
	it('renders soft bounds and the log-scale switch when both controls are enabled', () => {
		render(
			<AxesSection
				value={undefined}
				controls={{ minMax: true, logScale: true }}
				onChange={jest.fn()}
			/>,
		);

		expect(screen.getByTestId('panel-editor-v2-soft-min')).toBeInTheDocument();
		expect(screen.getByTestId('panel-editor-v2-soft-max')).toBeInTheDocument();
		expect(screen.getByTestId('panel-editor-v2-log-scale')).toBeInTheDocument();
	});

	it('hides the soft bounds when minMax is off', () => {
		render(
			<AxesSection
				value={undefined}
				controls={{ logScale: true }}
				onChange={jest.fn()}
			/>,
		);

		expect(
			screen.queryByTestId('panel-editor-v2-soft-min'),
		).not.toBeInTheDocument();
		expect(screen.getByTestId('panel-editor-v2-log-scale')).toBeInTheDocument();
	});

	it('writes a numeric soft min through onChange', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		render(
			<AxesSection
				value={undefined}
				controls={{ minMax: true }}
				onChange={onChange}
			/>,
		);

		await user.type(screen.getByTestId('panel-editor-v2-soft-min'), '5');

		expect(onChange).toHaveBeenCalledWith({ softMin: 5 });
	});

	it('clears a soft bound to null when the field is emptied', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		render(
			<AxesSection
				value={{ softMax: 100 }}
				controls={{ minMax: true }}
				onChange={onChange}
			/>,
		);

		await user.clear(screen.getByTestId('panel-editor-v2-soft-max'));

		expect(onChange).toHaveBeenCalledWith({ softMax: null });
	});

	it('offers the bucket-axis scale instead of the soft bounds when y is on', () => {
		render(
			<AxesSection
				value={undefined}
				controls={{ y: true }}
				onChange={jest.fn()}
			/>,
		);

		expect(screen.getByTestId('panel-editor-v2-y-scale')).toBeInTheDocument();
		expect(
			screen.queryByTestId('panel-editor-v2-soft-min'),
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('panel-editor-v2-log-scale'),
		).not.toBeInTheDocument();
	});

	it('offers every bucket-axis scale, symmetric log included', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		render(
			<AxesSection value={undefined} controls={{ y: true }} onChange={onChange} />,
		);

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
		render(
			<AxesSection
				value={{ y: { scale: DashboardtypesHeatmapYScaleDTO.symlog } }}
				controls={{ y: true }}
				onChange={jest.fn()}
			/>,
		);

		expect(screen.getByText(/Log on both sides of zero/)).toBeInTheDocument();
	});

	it('toggles the logarithmic scale through onChange', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		render(
			<AxesSection
				value={{ isLogScale: false }}
				controls={{ logScale: true }}
				onChange={onChange}
			/>,
		);

		await user.click(screen.getByTestId('panel-editor-v2-log-scale-log'));

		expect(onChange).toHaveBeenCalledWith({ isLogScale: true });
	});

	it('flags a soft min above the soft max', () => {
		render(
			<AxesSection
				value={{ softMin: 23, softMax: 12 }}
				controls={{ minMax: true }}
				onChange={jest.fn()}
			/>,
		);

		expect(
			screen.getByText("Min can't be greater than Max."),
		).toBeInTheDocument();
		expect(
			screen.queryByText(/The axis always shows at least this range/),
		).not.toBeInTheDocument();
	});

	it('writes the primary axis side', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		render(
			<AxesSection
				value={{ softMin: 0 }}
				controls={{ side: true }}
				onChange={onChange}
			/>,
		);

		await user.click(
			screen.getByTestId('panel-editor-v2-axis-side-button-right'),
		);

		expect(onChange).toHaveBeenCalledWith({ softMin: 0, side: 'right' });
	});

	it('adds a secondary axis on the right and removes it again', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		const { rerender } = render(
			<AxesSection
				value={{}}
				controls={{ secondary: true }}
				valueColumnKeys={['A', 'B']}
				onChange={onChange}
			/>,
		);

		await user.click(screen.getByTestId('panel-editor-v2-add-axis'));

		const added = onChange.mock.calls[0][0] as DashboardtypesAxesDTO;
		expect(added.secondary).toHaveLength(1);
		expect(added.secondary?.[0]).toMatchObject({ side: 'right', series: [] });
		expect(added.secondary?.[0].id).not.toBe('');

		rerender(
			<AxesSection
				value={added}
				controls={{ secondary: true }}
				valueColumnKeys={['A', 'B']}
				onChange={onChange}
			/>,
		);
		// A new axis opens in edit mode and shows its fields.
		expect(screen.getByTestId('secondary-axis-0-series-hint')).toHaveTextContent(
			'Pick the series to draw on this axis',
		);

		await user.click(screen.getByTestId('secondary-axis-save-0'));
		expect(screen.getByTestId('secondary-axis-view-0')).toHaveTextContent(
			'Right · no series',
		);

		await user.click(screen.getByTestId('secondary-axis-remove-0'));

		expect(onChange).toHaveBeenLastCalledWith({ secondary: undefined });
	});

	it('restores an existing axis when its edit is discarded', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		const saved: DashboardtypesSecondaryAxisDTO = {
			id: 'a',
			side: DashboardtypesSecondaryAxisSideDTO.left,
			series: [],
		};
		function Harness(): JSX.Element {
			const [value, setValue] = useState<DashboardtypesAxesDTO>({
				secondary: [saved],
			});
			return (
				<AxesSection
					value={value}
					controls={{ secondary: true }}
					onChange={(next): void => {
						setValue(next);
						onChange(next);
					}}
				/>
			);
		}
		render(<Harness />);

		await user.click(screen.getByTestId('secondary-axis-edit-0'));
		await user.click(screen.getByTestId('secondary-axis-0-side-button-right'));
		expect(onChange).toHaveBeenLastCalledWith({
			secondary: [{ ...saved, side: DashboardtypesSecondaryAxisSideDTO.right }],
		});

		await user.click(screen.getByTestId('secondary-axis-discard-0'));

		expect(onChange).toHaveBeenLastCalledWith({ secondary: [saved] });
	});

	it('removes a new axis that is discarded before saving', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		// The list only shows the rows its value holds, so the harness feeds edits back.
		function Harness(): JSX.Element {
			const [value, setValue] = useState<DashboardtypesAxesDTO>({});
			return (
				<AxesSection
					value={value}
					controls={{ secondary: true }}
					onChange={(next): void => {
						setValue(next);
						onChange(next);
					}}
				/>
			);
		}
		render(<Harness />);

		await user.click(screen.getByTestId('panel-editor-v2-add-axis'));
		expect(screen.getByTestId('secondary-axis-0')).toBeInTheDocument();

		await user.click(screen.getByTestId('secondary-axis-discard-0'));

		expect(onChange).toHaveBeenLastCalledWith({ secondary: undefined });
		expect(screen.queryByTestId('secondary-axis-0')).not.toBeInTheDocument();
	});

	it('summarises each saved axis by side and series', () => {
		render(
			<AxesSection
				value={{
					secondary: [
						{ id: 'a', series: ['A'] },
						{ id: 'b', series: [] },
					],
				}}
				controls={{ secondary: true }}
				valueColumnKeys={['A', 'B']}
				onChange={jest.fn()}
			/>,
		);

		expect(screen.getByTestId('secondary-axis-view-1')).toHaveTextContent(
			'Right · no series',
		);
		expect(screen.getByTestId('secondary-axis-view-0')).toHaveTextContent('A');
	});

	it('edits an axis in a dialog, writing its label, decimals and stack mode', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		function Harness(): JSX.Element {
			const [value, setValue] = useState<DashboardtypesAxesDTO>({
				secondary: [{ id: 'a', series: [] }],
			});
			return (
				<AxesSection
					value={value}
					controls={{
						secondary: true,
						secondaryStack: true,
						secondaryPercentStack: true,
					}}
					onChange={(next): void => {
						setValue(next);
						onChange(next);
					}}
				/>
			);
		}
		render(<Harness />);
		expect(screen.queryByTestId('secondary-axis-dialog')).not.toBeInTheDocument();

		await user.click(screen.getByTestId('secondary-axis-edit-0'));
		expect(screen.getByTestId('secondary-axis-dialog')).toBeInTheDocument();

		await user.type(
			screen.getByTestId('secondary-axis-0-label-field'),
			'Latency',
		);
		await user.click(screen.getByTestId('secondary-axis-0-decimals-3'));
		await user.click(screen.getByTestId('secondary-axis-0-stack-percent'));
		expect(onChange).toHaveBeenLastCalledWith({
			secondary: [
				{
					id: 'a',
					series: [],
					label: 'Latency',
					decimalPrecision: DashboardtypesPrecisionOptionDTO.NUMBER_3,
					stack: DashboardtypesStackModeDTO.percent,
				},
			],
		});

		await user.click(screen.getByTestId('secondary-axis-save-0'));
		expect(screen.queryByTestId('secondary-axis-dialog')).not.toBeInTheDocument();
		expect(screen.getByTestId('secondary-axis-view-0')).toHaveTextContent(
			'Latency',
		);
	});

	it('offers no percent stack to a kind without one', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<AxesSection
				value={{ secondary: [{ id: 'a', series: [] }] }}
				controls={{ secondary: true, secondaryStack: true }}
				onChange={jest.fn()}
			/>,
		);
		await user.click(screen.getByTestId('secondary-axis-edit-0'));

		expect(
			screen.getByTestId('secondary-axis-0-stack-normal'),
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('secondary-axis-0-stack-percent'),
		).not.toBeInTheDocument();
	});

	it('asks for labels when two axes share a unit', () => {
		render(
			<AxesSection
				value={{ secondary: [{ id: 'a', unit: 'ms', series: [] }] }}
				controls={{ secondary: true }}
				yAxisUnit="ms"
				onChange={jest.fn()}
			/>,
		);

		expect(screen.getByText(SAME_UNIT_LABEL_HINT)).toBeInTheDocument();
	});

	it('writes a line override and drops it again when it matches the panel', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		function Harness(): JSX.Element {
			const [value, setValue] = useState<DashboardtypesAxesDTO>({
				secondary: [{ id: 'a', series: [] }],
			});
			return (
				<AxesSection
					value={value}
					controls={{ secondary: true, secondaryAppearance: true }}
					chartAppearance={{ lineStyle: DashboardtypesLineStyleDTO.solid }}
					onChange={(next): void => {
						setValue(next);
						onChange(next);
					}}
				/>
			);
		}
		render(<Harness />);
		await user.click(screen.getByTestId('secondary-axis-edit-0'));

		await user.click(screen.getByTestId('secondary-axis-0-line-style-dashed'));
		expect(onChange).toHaveBeenLastCalledWith({
			secondary: [
				{
					id: 'a',
					series: [],
					chartAppearance: { lineStyle: DashboardtypesLineStyleDTO.dashed },
				},
			],
		});

		await user.click(screen.getByTestId('secondary-axis-0-line-style-solid'));
		expect(onChange).toHaveBeenLastCalledWith({
			secondary: [{ id: 'a', series: [], chartAppearance: undefined }],
		});
	});
});
