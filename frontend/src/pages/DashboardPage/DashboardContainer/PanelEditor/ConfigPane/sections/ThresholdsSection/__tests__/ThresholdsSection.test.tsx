import { useState } from 'react';
import type { DashboardtypesAxisThresholdDTO } from 'api/generated/services/sigNoz.schemas';
import { ThresholdAxisPicker } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import type { AnyThreshold } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { secondaryAxisOf } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/__tests__/fixtures';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';

import ThresholdsSection from '../ThresholdsSection';

const THRESHOLDS: DashboardtypesAxisThresholdDTO[] = [
	{ value: 80, color: '#F5B225', label: 'High', unit: 'percent', axisId: '' },
];

const KEPT: AnyThreshold = { value: 5, color: '#F5B225', axisId: '' };

// Stateful harness for flows that depend on the value updating (add/discard/live);
// omits `controls` to exercise the default `label` variant.
function Harness({
	yAxisUnit,
	initial = [],
}: {
	yAxisUnit?: string;
	initial?: AnyThreshold[];
}): JSX.Element {
	const [value, setValue] = useState<AnyThreshold[]>(initial);
	return (
		<ThresholdsSection value={value} onChange={setValue} yAxisUnit={yAxisUnit} />
	);
}

describe('ThresholdsSection', () => {
	it('renders only the add button when there are no thresholds', () => {
		render(<ThresholdsSection value={undefined} onChange={jest.fn()} />);

		expect(
			screen.getByTestId('panel-editor-v2-add-threshold'),
		).toBeInTheDocument();
		expect(screen.queryByTestId('threshold-edit-0')).not.toBeInTheDocument();
	});

	it('shows an existing threshold in view mode (no form until Edit)', () => {
		render(<ThresholdsSection value={THRESHOLDS} onChange={jest.fn()} />);

		expect(screen.getByTestId('threshold-edit-0')).toBeInTheDocument();
		expect(screen.getByText('High')).toBeInTheDocument();
		expect(screen.queryByTestId('threshold-value-0')).not.toBeInTheDocument();
	});

	it('edits a threshold value and commits it on Save', async () => {
		const user = userEvent.setup();
		const onChange = jest.fn();
		render(<ThresholdsSection value={THRESHOLDS} onChange={onChange} />);

		await user.click(screen.getByTestId('threshold-edit-0'));
		const valueInput = screen.getByTestId('threshold-value-0');
		expect(valueInput).toHaveValue(80);

		await user.clear(valueInput);
		await user.type(valueInput, '90');
		await user.click(screen.getByTestId('threshold-save-0'));

		expect(onChange).toHaveBeenLastCalledWith([
			{ value: 90, color: '#F5B225', label: 'High', unit: 'percent', axisId: '' },
		]);
	});

	it('persists an empty-string label when none is provided', async () => {
		const user = userEvent.setup();
		const onChange = jest.fn();
		// Label absent (e.g. a pre-existing spec); spec requires a string, so save
		// must send '' not undefined.
		const noLabel = [{ value: 50, color: '#F1575F' }] as AnyThreshold[];
		render(<ThresholdsSection value={noLabel} onChange={onChange} />);

		await user.click(screen.getByTestId('threshold-edit-0'));
		await user.click(screen.getByTestId('threshold-save-0'));

		expect(onChange).toHaveBeenCalledWith([
			{ value: 50, color: '#F1575F', label: '' },
		]);
	});

	it('reflects edits live (before Save) so the preview can react', async () => {
		const user = userEvent.setup();
		const onChange = jest.fn();
		render(<ThresholdsSection value={THRESHOLDS} onChange={onChange} />);

		await user.click(screen.getByTestId('threshold-edit-0'));
		await user.clear(screen.getByTestId('threshold-value-0'));
		await user.type(screen.getByTestId('threshold-value-0'), '90');

		// No Save click — the edit is pushed up (debounced) for the preview to render.
		await waitFor(() =>
			expect(onChange).toHaveBeenLastCalledWith([
				{ value: 90, color: '#F5B225', label: 'High', unit: 'percent', axisId: '' },
			]),
		);
	});

	it('reverts the live edits to the saved value on Discard', async () => {
		const user = userEvent.setup();
		render(<Harness initial={THRESHOLDS} />);

		await user.click(screen.getByTestId('threshold-edit-0'));
		await user.clear(screen.getByTestId('threshold-value-0'));
		await user.type(screen.getByTestId('threshold-value-0'), '90');
		await user.click(screen.getByTestId('threshold-discard-0'));

		// Back to view mode, and re-opening shows the rolled-back 80, not 90.
		expect(screen.queryByTestId('threshold-value-0')).not.toBeInTheDocument();
		await user.click(screen.getByTestId('threshold-edit-0'));
		expect(screen.getByTestId('threshold-value-0')).toHaveValue(80);
	});

	it('removes a threshold from view mode', async () => {
		const user = userEvent.setup();
		const onChange = jest.fn();
		render(<ThresholdsSection value={THRESHOLDS} onChange={onChange} />);

		await user.click(screen.getByTestId('threshold-remove-0'));

		expect(onChange).toHaveBeenCalledWith([]);
	});

	it('adds a threshold that opens in edit mode, and discards it away', async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.click(screen.getByTestId('panel-editor-v2-add-threshold'));
		expect(screen.getByTestId('threshold-value-0')).toBeInTheDocument();

		// Discarding a never-saved row removes it entirely.
		await user.click(screen.getByTestId('threshold-discard-0'));
		expect(screen.queryByTestId('threshold-value-0')).not.toBeInTheDocument();
		expect(screen.queryByTestId('threshold-edit-0')).not.toBeInTheDocument();
	});

	it('closes the row still in edit mode when another is added', async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.click(screen.getByTestId('panel-editor-v2-add-threshold'));
		await user.type(screen.getByTestId('threshold-value-0'), '10');
		await user.click(screen.getByTestId('panel-editor-v2-add-threshold'));

		expect(screen.getByTestId('threshold-value-1')).toBeInTheDocument();
		expect(screen.queryByTestId('threshold-value-0')).not.toBeInTheDocument();
	});

	it('flags a threshold unit in a different category than the y-axis unit', async () => {
		const user = userEvent.setup();
		render(
			<ThresholdsSection
				value={[{ value: 80, color: '#F5B225', label: '', unit: 'ms' }]}
				yAxisUnit="bytes"
				onChange={jest.fn()}
			/>,
		);

		await user.click(screen.getByTestId('threshold-edit-0'));
		expect(screen.getByTestId('threshold-unit-invalid-0')).toBeInTheDocument();
	});

	it('does not flag a threshold unit in the same category as the y-axis unit', async () => {
		const user = userEvent.setup();
		render(
			<ThresholdsSection
				value={[{ value: 80, color: '#F5B225', label: '', unit: 'ms' }]}
				yAxisUnit="s"
				onChange={jest.fn()}
			/>,
		);

		await user.click(screen.getByTestId('threshold-edit-0'));
		expect(
			screen.queryByTestId('threshold-unit-invalid-0'),
		).not.toBeInTheDocument();
	});
});

describe('ThresholdsSection with an axis picker', () => {
	function AxisHarness({
		onChange,
	}: {
		onChange: (next: AnyThreshold[]) => void;
	}): JSX.Element {
		const [value, setValue] = useState<AnyThreshold[]>([]);
		return (
			<ThresholdsSection
				value={value}
				controls={{ axis: ThresholdAxisPicker.SCATTER }}
				axisColumnUnits={{ x: 'reqps', y: 'ms' }}
				onChange={(next): void => {
					setValue(next);
					onChange(next);
				}}
			/>
		);
	}

	it('adds a y threshold and saves the picked axis', async () => {
		const user = userEvent.setup();
		const onChange = jest.fn();
		render(<AxisHarness onChange={onChange} />);

		await user.click(screen.getByTestId('panel-editor-v2-add-threshold'));
		expect(onChange).toHaveBeenLastCalledWith([
			expect.objectContaining({ axis: 'y' }),
		]);

		await user.click(screen.getByTestId('threshold-axis-0-x'));
		await user.click(screen.getByTestId('threshold-save-0'));

		expect(onChange).toHaveBeenLastCalledWith([
			expect.objectContaining({ axis: 'x' }),
		]);
		expect(screen.getByText('X axis')).toBeInTheDocument();
	});

	it('hides the axis picker without the control', async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.click(screen.getByTestId('panel-editor-v2-add-threshold'));

		expect(screen.queryByTestId('threshold-axis-0')).not.toBeInTheDocument();
	});

	it('lists the primary and secondary axes and saves the picked id', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn() as jest.MockedFunction<
			(next: AnyThreshold[]) => void
		>;
		function SecondaryHarness(): JSX.Element {
			const [value, setValue] = useState<AnyThreshold[]>([]);
			return (
				<ThresholdsSection
					value={value}
					controls={{ axis: ThresholdAxisPicker.SECONDARY }}
					yAxisUnit="reqps"
					primaryAxisLabel="Traffic"
					secondaryAxes={[secondaryAxisOf({ id: 'lat', unit: 'ms' })]}
					onChange={(next): void => {
						setValue(next);
						onChange(next);
					}}
				/>
			);
		}
		render(<SecondaryHarness />);

		await user.click(screen.getByTestId('panel-editor-v2-add-threshold'));
		expect(onChange).toHaveBeenLastCalledWith([
			expect.objectContaining({ axisId: '' }),
		]);

		await user.click(
			within(screen.getByTestId('threshold-axis-0')).getByRole('combobox'),
		);
		await expect(
			screen.findByRole('option', { name: 'Traffic · reqps' }),
		).resolves.toBeInTheDocument();
		await user.click(
			await screen.findByRole('option', { name: 'Secondary axis 1 · ms' }),
		);
		await user.click(screen.getByTestId('threshold-save-0'));

		expect(onChange).toHaveBeenLastCalledWith([
			expect.objectContaining({ axisId: 'lat' }),
		]);
	});

	it('hides the secondary axis picker while the panel has one axis', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<ThresholdsSection
				value={[]}
				controls={{ axis: ThresholdAxisPicker.SECONDARY }}
				secondaryAxes={[]}
				onChange={jest.fn()}
			/>,
		);

		await user.click(screen.getByTestId('panel-editor-v2-add-threshold'));

		expect(screen.queryByTestId('threshold-axis-0')).not.toBeInTheDocument();
	});

	it.each([
		{ outcome: 'dropped', value: [KEPT] },
		{
			outcome: 'moved',
			value: [{ value: 500, color: '#F5B225', unit: 'ms', axisId: '' }, KEPT],
		},
	])(
		"leaves edit mode when a removed axis's threshold is $outcome",
		async ({ value }) => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			const controls = { axis: ThresholdAxisPicker.SECONDARY };
			const { rerender } = render(
				<ThresholdsSection
					value={[{ value: 500, color: '#F5B225', axisId: 'lat' }, KEPT]}
					controls={controls}
					secondaryAxes={[secondaryAxisOf({ id: 'lat', unit: 'ms' })]}
					onChange={jest.fn()}
				/>,
			);
			await user.click(screen.getByTestId('threshold-edit-0'));

			rerender(
				<ThresholdsSection
					value={value}
					controls={controls}
					secondaryAxes={[]}
					onChange={jest.fn()}
				/>,
			);

			expect(screen.getByTestId('threshold-edit-0')).toBeInTheDocument();
			expect(screen.queryByTestId('threshold-value-0')).not.toBeInTheDocument();
		},
	);
});
