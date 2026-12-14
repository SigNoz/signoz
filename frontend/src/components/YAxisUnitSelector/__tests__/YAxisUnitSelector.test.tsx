import { render, screen, userEvent } from 'tests/test-utils';

import { YAxisCategoryNames } from '../constants';
import { UniversalYAxisUnit, YAxisSource } from '../types';
import YAxisUnitSelector from '../YAxisUnitSelector';

describe('YAxisUnitSelector', () => {
	const mockOnChange = jest.fn();
	let user: ReturnType<typeof userEvent.setup>;

	// jsdom drops a click on a Combobox row: search the label and press Enter.
	const pick = async (label: string): Promise<void> => {
		await user.click(screen.getByTestId('unit'));
		await user.click(await screen.findByTestId('unit-search'));
		await user.paste(label);
		await user.keyboard('{Enter}');
	};

	beforeEach(() => {
		mockOnChange.mockClear();
		user = userEvent.setup();
	});

	it('renders with default placeholder', () => {
		render(
			<YAxisUnitSelector
				value=""
				onChange={mockOnChange}
				source={YAxisSource.ALERTS}
				data-testid="unit"
			/>,
		);
		expect(screen.getByText('Please select a unit')).toBeInTheDocument();
	});

	it('renders with custom placeholder', () => {
		render(
			<YAxisUnitSelector
				value=""
				onChange={mockOnChange}
				placeholder="Custom placeholder"
				source={YAxisSource.ALERTS}
				data-testid="unit"
			/>,
		);
		expect(screen.queryByText('Custom placeholder')).toBeInTheDocument();
	});

	it('calls onChange when a value is selected', async () => {
		render(
			<YAxisUnitSelector
				value=""
				onChange={mockOnChange}
				source={YAxisSource.ALERTS}
				data-testid="unit"
			/>,
		);

		await pick('Bytes (B)');

		expect(mockOnChange).toHaveBeenCalledWith('By');
	});

	it('filters options based on search input', async () => {
		render(
			<YAxisUnitSelector
				value=""
				onChange={mockOnChange}
				source={YAxisSource.ALERTS}
				data-testid="unit"
			/>,
		);

		await user.click(screen.getByTestId('unit'));
		await user.type(await screen.findByTestId('unit-search'), 'bytes/sec');

		expect(screen.getByText('Bytes/sec')).toBeInTheDocument();
		expect(screen.queryByText('Seconds (s)')).not.toBeInTheDocument();
	});

	it('shows all categories and their units', async () => {
		render(
			<YAxisUnitSelector
				value=""
				onChange={mockOnChange}
				source={YAxisSource.ALERTS}
				data-testid="unit"
			/>,
		);

		await user.click(screen.getByTestId('unit'));

		// Check for category headers
		expect(screen.getByText('Data')).toBeInTheDocument();
		expect(screen.getByText('Time')).toBeInTheDocument();

		// Check for some common units
		expect(screen.getByText('Bytes (B)')).toBeInTheDocument();
		expect(screen.getByText('Seconds (s)')).toBeInTheDocument();
	});

	it('shows warning message when incompatible unit is selected', async () => {
		render(
			<YAxisUnitSelector
				source={YAxisSource.ALERTS}
				data-testid="unit"
				value="By"
				onChange={mockOnChange}
				initialValue="s"
			/>,
		);
		const warningIcon = screen.getByLabelText('warning');
		expect(warningIcon).toBeInTheDocument();
		await user.hover(warningIcon);
		await expect(
			screen.findByText(
				'Unit mismatch. The metric was sent with unit Seconds (s), but Bytes (B) is selected.',
			),
		).resolves.toBeInTheDocument();
	});

	it('does not show warning message when compatible unit is selected', () => {
		render(
			<YAxisUnitSelector
				source={YAxisSource.ALERTS}
				data-testid="unit"
				value="s"
				onChange={mockOnChange}
				initialValue="s"
			/>,
		);
		const warningIcon = screen.queryByLabelText('warning');
		expect(warningIcon).not.toBeInTheDocument();
	});

	it('uses categories override to render custom units', async () => {
		const customCategories = [
			{
				name: YAxisCategoryNames.Data,
				units: [
					{
						id: UniversalYAxisUnit.BYTES,
						name: 'Custom Bytes (B)',
					},
				],
			},
		];

		render(
			<YAxisUnitSelector
				value=""
				onChange={mockOnChange}
				source={YAxisSource.ALERTS}
				data-testid="unit"
				categoriesOverride={customCategories}
			/>,
		);

		await user.click(screen.getByTestId('unit'));

		expect(screen.getByText('Custom Bytes (B)')).toBeInTheDocument();
		expect(screen.queryByText('Bytes (B)')).not.toBeInTheDocument();
	});
});
