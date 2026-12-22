import type { ComponentProps } from 'react';
import { DashboardtypesHeatmapYScaleDTO } from 'api/generated/services/sigNoz.schemas';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';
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

	it('adds a secondary axis on the right and opens it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		const onEditAxis = jest.fn() as jest.MockedFunction<(id: string) => void>;
		render(
			<AxesSection
				value={{}}
				controls={{ secondary: true }}
				onChange={onChange}
				onEditAxis={onEditAxis}
			/>,
		);
		expect(screen.queryByTestId('primary-axis-view-0')).not.toBeInTheDocument();

		await user.click(screen.getByTestId('panel-editor-v2-add-axis'));

		const added = onChange.mock.calls[0][0].secondary?.[0];
		expect(added).toMatchObject({ side: 'right', series: [] });
		expect(added?.id).not.toBe('');
		expect(onEditAxis).toHaveBeenCalledWith(added?.id);
	});

	it('removes a secondary axis from its card', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<AxesSectionOnChange>;
		render(
			<AxesSection
				value={{ secondary: [{ id: 'a', series: [] }] }}
				controls={{ secondary: true }}
				onChange={onChange}
			/>,
		);

		await user.click(screen.getByTestId('secondary-axis-remove-0'));

		expect(onChange).toHaveBeenLastCalledWith({ secondary: undefined });
	});

	it('collapses the primary axis to a card once there is a secondary axis', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onEditAxis = jest.fn() as jest.MockedFunction<(id: string) => void>;
		render(
			<AxesSection
				value={{ label: 'Traffic', secondary: [{ id: 'a', series: ['B'] }] }}
				controls={{ minMax: true, side: true, secondary: true }}
				valueColumnKeys={['A', 'B']}
				yAxisUnit="ms"
				onChange={jest.fn()}
				onEditAxis={onEditAxis}
			/>,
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
});
