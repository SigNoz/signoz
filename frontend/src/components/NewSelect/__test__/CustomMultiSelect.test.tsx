import {
	fireEvent,
	render,
	screen,
	userEvent,
	waitFor,
	within,
} from 'tests/test-utils';
import { mockVirtualListLayout } from 'tests/virtualListLayout';

import CustomMultiSelect from '../CustomMultiSelect';

// Mock scrollIntoView which isn't available in JSDOM
window.HTMLElement.prototype.scrollIntoView = jest.fn();

mockVirtualListLayout({ viewportHeight: 300, itemHeight: 100 });

// Mock options data
const mockOptions = [
	{ label: 'Option 1', value: 'option1' },
	{ label: 'Option 2', value: 'option2' },
	{ label: 'Option 3', value: 'option3' },
];

const mockGroupedOptions = [
	{
		label: 'Group 1',
		options: [
			{ label: 'Group 1 - Option 1', value: 'g1-option1' },
			{ label: 'Group 1 - Option 2', value: 'g1-option2' },
		],
	},
	{
		label: 'Group 2',
		options: [
			{ label: 'Group 2 - Option 1', value: 'g2-option1' },
			{ label: 'Group 2 - Option 2', value: 'g2-option2' },
		],
	},
];

describe('CustomMultiSelect Component', () => {
	it('renders with placeholder', () => {
		const handleChange = jest.fn();
		render(
			<CustomMultiSelect
				placeholder="Select multiple options"
				options={mockOptions}
				onChange={handleChange}
			/>,
		);

		// Check placeholder exists
		const placeholderElement = screen.getByText('Select multiple options');
		expect(placeholderElement).toBeInTheDocument();
	});

	it('opens dropdown when clicked', async () => {
		const handleChange = jest.fn();
		render(<CustomMultiSelect options={mockOptions} onChange={handleChange} />);

		// Click to open the dropdown
		const selectElement = screen.getByRole('combobox');
		fireEvent.mouseDown(selectElement);

		// Wait for dropdown to appear
		await waitFor(() => {
			expect(screen.getByText('ALL')).toBeInTheDocument(); // The ALL option
			expect(screen.getByText('Option 1')).toBeInTheDocument();
			expect(screen.getByText('Option 2')).toBeInTheDocument();
			expect(screen.getByText('Option 3')).toBeInTheDocument();
		});
	});

	it('selects multiple options', async () => {
		const handleChange = jest.fn();

		// Start with option1 already selected
		render(
			<CustomMultiSelect
				options={mockOptions}
				onChange={handleChange}
				value={['option1']}
			/>,
		);

		// Open dropdown
		const selectElement = screen.getByRole('combobox');
		fireEvent.mouseDown(selectElement);

		// Wait for dropdown to appear
		await waitFor(() => {
			expect(screen.getByText('Option 3')).toBeInTheDocument();
		});

		// Click on Option 3
		const option3 = screen.getByText('Option 3');
		fireEvent.click(option3);

		// Verify onChange was called with the right values
		expect(handleChange).toHaveBeenCalled();
	});

	it('selects ALL options when ALL is clicked', async () => {
		const handleChange = jest.fn();
		render(
			<CustomMultiSelect
				options={mockOptions}
				onChange={handleChange}
				enableAllSelection
			/>,
		);

		// Open dropdown
		const selectElement = screen.getByRole('combobox');
		fireEvent.mouseDown(selectElement);

		// Wait for dropdown to appear
		await waitFor(() => {
			expect(screen.getByText('ALL')).toBeInTheDocument();
		});

		// Click on ALL option
		const allOption = screen.getByText('ALL');
		fireEvent.click(allOption);

		// Verify onChange was called with all option values
		expect(handleChange).toHaveBeenCalledWith(
			['option1', 'option2', 'option3'],
			expect.arrayContaining([
				expect.objectContaining({ value: 'option1' }),
				expect.objectContaining({ value: 'option2' }),
				expect.objectContaining({ value: 'option3' }),
			]),
		);
	});

	it('displays selected options as tags', async () => {
		render(
			<CustomMultiSelect options={mockOptions} value={['option1', 'option2']} />,
		);

		// Check that option values are shown as tags (not labels)
		expect(screen.getByText('option1')).toBeInTheDocument();
		expect(screen.getByText('option2')).toBeInTheDocument();
	});

	it('removes a tag when clicked', async () => {
		const user = userEvent.setup();
		const handleChange = jest.fn();
		render(
			<CustomMultiSelect
				options={mockOptions}
				value={['option1', 'option2']}
				onChange={handleChange}
			/>,
		);

		// Find close button on Option 1 tag and click it
		await user.click(screen.getByLabelText('Remove tag option1'));

		// Verify onChange was called with remaining option
		expect(handleChange).toHaveBeenCalledWith(
			['option2'],
			expect.arrayContaining([expect.objectContaining({ value: 'option2' })]),
		);
	});

	it('filters options when searching', async () => {
		const user = userEvent.setup();
		render(<CustomMultiSelect options={mockOptions} />);

		// Open dropdown
		const selectElement = screen.getByRole('combobox');
		await user.click(selectElement);

		// Type into search box - the combobox is the search input
		await user.type(selectElement, '2');

		await waitFor(() =>
			expect(screen.queryByTestId('option-item-option1')).not.toBeInTheDocument(),
		);
		expect(
			within(screen.getByTestId('custom-multiselect-dropdown'))
				.getAllByTestId(/^option-item-/)
				.map((option) => option.dataset.testid),
		).toStrictEqual(['option-item-2', 'option-item-option2']);
	});

	it('renders grouped options correctly', async () => {
		render(<CustomMultiSelect options={mockGroupedOptions} />);

		// Open dropdown
		const selectElement = screen.getByRole('combobox');
		fireEvent.mouseDown(selectElement);

		// Check group headers and options
		await waitFor(() => {
			expect(screen.getByText('Group 1')).toBeInTheDocument();
			expect(screen.getByText('Group 2')).toBeInTheDocument();
			expect(screen.getByText('Group 1 - Option 1')).toBeInTheDocument();
			expect(screen.getByText('Group 1 - Option 2')).toBeInTheDocument();
			expect(screen.getByText('Group 2 - Option 1')).toBeInTheDocument();
			expect(screen.getByText('Group 2 - Option 2')).toBeInTheDocument();
		});
	});

	it('shows loading state', () => {
		render(<CustomMultiSelect options={mockOptions} loading />);

		// Open dropdown
		const selectElement = screen.getByRole('combobox');
		fireEvent.mouseDown(selectElement);

		// Check loading text is displayed
		expect(screen.getByText('Refreshing values...')).toBeInTheDocument();
	});

	it('shows error message', () => {
		render(
			<CustomMultiSelect
				options={mockOptions}
				errorMessage="Test error message"
			/>,
		);

		// Open dropdown
		const selectElement = screen.getByRole('combobox');
		fireEvent.mouseDown(selectElement);

		// Check error message is displayed
		expect(screen.getByText('Test error message')).toBeInTheDocument();
	});

	it('shows no data message', () => {
		render(<CustomMultiSelect options={[]} noDataMessage="No data available" />);

		// Open dropdown
		const selectElement = screen.getByRole('combobox');
		fireEvent.mouseDown(selectElement);

		// Check no data message is displayed
		expect(screen.getByText('No data available')).toBeInTheDocument();
	});

	it('shows "ALL" tag when all options are selected', () => {
		render(
			<CustomMultiSelect
				options={mockOptions}
				value={['option1', 'option2', 'option3']}
				maxTagCount={2}
			/>,
		);

		// When all options are selected, component shows ALL tag instead
		expect(screen.getByText('ALL')).toBeInTheDocument();
	});

	describe('section visibility when ALL is selected', () => {
		it('keeps group headers visible when every grouped value is selected', async () => {
			const user = userEvent.setup();
			render(
				<CustomMultiSelect
					options={mockGroupedOptions}
					value={['g1-option1', 'g1-option2', 'g2-option1', 'g2-option2']}
				/>,
			);

			await user.click(screen.getByRole('combobox'));

			await waitFor(() => {
				expect(screen.getByText('Group 1')).toBeInTheDocument();
				expect(screen.getByText('Group 2')).toBeInTheDocument();
			});
		});

		it('keeps every grouped option visible within its section when all are selected', async () => {
			const user = userEvent.setup();
			render(
				<CustomMultiSelect
					options={mockGroupedOptions}
					value={['g1-option1', 'g1-option2', 'g2-option1', 'g2-option2']}
				/>,
			);

			await user.click(screen.getByRole('combobox'));

			await waitFor(() => {
				const group1Region = screen.getByRole('group', {
					name: 'Group 1 options',
				});
				const group2Region = screen.getByRole('group', {
					name: 'Group 2 options',
				});

				// Each option stays inside its original section rather than being
				// hoisted into a flat selected-first list.
				expect(group1Region).toHaveTextContent('Group 1 - Option 1');
				expect(group1Region).toHaveTextContent('Group 1 - Option 2');
				expect(group2Region).toHaveTextContent('Group 2 - Option 1');
				expect(group2Region).toHaveTextContent('Group 2 - Option 2');
			});
		});

		it('keeps group headers visible when value is the ALL sentinel', async () => {
			const user = userEvent.setup();
			render(
				<CustomMultiSelect
					options={mockGroupedOptions}
					value={'__ALL__' as unknown as string[]}
				/>,
			);

			await user.click(screen.getByRole('combobox'));

			await waitFor(() => {
				expect(screen.getByText('Group 1')).toBeInTheDocument();
				expect(screen.getByText('Group 2')).toBeInTheDocument();
			});
		});
	});

	it('numbers an option by its place in the list, also when it mounts after a scroll', async () => {
		const options = Array.from({ length: 50 }, (_, index) => ({
			label: `Option ${index}`,
			value: `option${index}`,
		}));
		render(<CustomMultiSelect options={options} enableAllSelection={false} />);
		fireEvent.mouseDown(screen.getByRole('combobox'));

		const first = await screen.findByText('Option 0');
		expect(first).toBeInTheDocument();
		const scroller = screen.getByTestId('custom-multiselect-options');
		scroller.scrollTop = scroller.scrollHeight;
		fireEvent.scroll(scroller);

		expect(screen.getByTestId('option-item-option49')).toHaveAttribute(
			'id',
			expect.stringMatching(/-option-49$/),
		);
	});

	it('keeps the selected values while a Backspace is held', async () => {
		const user = userEvent.setup();
		const handleChange = jest.fn();
		render(
			<CustomMultiSelect
				options={mockOptions}
				value={['option1', 'option2']}
				onChange={handleChange}
			/>,
		);
		const combobox = screen.getByRole('combobox');
		await user.click(combobox);

		fireEvent.keyDown(combobox, { key: 'Backspace', repeat: true });
		expect(handleChange).not.toHaveBeenCalled();

		fireEvent.keyDown(combobox, { key: 'Backspace' });
		expect(handleChange).toHaveBeenCalledTimes(1);
	});
});
