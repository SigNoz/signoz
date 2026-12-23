import type { ComponentProps } from 'react';
import {
	fireEvent,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';

import MultiSelectFilter from '../MultiSelectFilter';

const OPTIONS = [
	{ value: 'ada@example.com', label: 'Ada' },
	{ value: 'bob@example.com', label: 'Bob' },
];

function renderFilter(
	props: Partial<ComponentProps<typeof MultiSelectFilter>> = {},
): void {
	render(
		<MultiSelectFilter
			value={[]}
			options={OPTIONS}
			placeholder="Created by"
			testId="creators"
			onChange={jest.fn()}
			onCommit={jest.fn()}
			{...props}
		/>,
	);
}

type SearchSpy = jest.MockedFunction<(text: string) => void>;

const searchInput = (): HTMLElement =>
	within(screen.getByTestId('creators')).getByRole('combobox');

describe('MultiSelectFilter', () => {
	it('filters the options locally without onSearch', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderFilter();

		await user.type(searchInput(), 'ad');

		await expect(
			screen.findByTestId('creators-option-ada@example.com'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('creators-option-bob@example.com'),
		).not.toBeInTheDocument();
	});

	it('shows the options as given while the caller searches', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderFilter({ searchValue: 'ad', onSearch: jest.fn() });

		await user.click(searchInput());

		expect(searchInput()).toHaveValue('ad');
		await expect(
			screen.findByTestId('creators-option-ada@example.com'),
		).resolves.toBeInTheDocument();
		expect(
			screen.getByTestId('creators-option-bob@example.com'),
		).toBeInTheDocument();
	});

	it('reports the typed text through onSearch', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onSearch = jest.fn() as SearchSpy;
		renderFilter({ searchValue: 'ad', onSearch });

		await user.type(searchInput(), 'x');

		expect(onSearch).toHaveBeenLastCalledWith('adx');
	});

	it('clears the search when the dropdown closes', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onSearch = jest.fn() as SearchSpy;
		renderFilter({ searchValue: 'ad', onSearch });

		await user.click(searchInput());
		await screen.findByTestId('creators-option-ada@example.com');
		onSearch.mockClear();
		await user.keyboard('{Escape}');

		expect(onSearch).toHaveBeenCalledWith('');
	});

	it('lists a selected value missing from the search results', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderFilter({ value: ['zed@example.com'], onSearch: jest.fn() });

		await user.click(searchInput());

		await expect(
			screen.findByTestId('creators-option-zed@example.com'),
		).resolves.toHaveTextContent('zed@example.com');
	});

	it('does not add a missing selected value without onSearch', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderFilter({ value: ['zed@example.com'] });

		await user.click(searchInput());
		await screen.findByTestId('creators-option-ada@example.com');

		expect(
			screen.queryByTestId('creators-option-zed@example.com'),
		).not.toBeInTheDocument();
	});

	it('removes the last value on Backspace, but not while the key is held', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn();
		renderFilter({ value: ['ada@example.com', 'bob@example.com'], onChange });
		await user.click(searchInput());

		fireEvent.keyDown(searchInput(), { key: 'Backspace', repeat: true });
		expect(onChange).not.toHaveBeenCalled();

		await user.keyboard('{Backspace}');
		expect(onChange).toHaveBeenCalledWith(['ada@example.com']);
	});
});
