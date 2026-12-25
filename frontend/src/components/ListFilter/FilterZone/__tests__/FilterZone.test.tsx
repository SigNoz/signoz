import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';

import type { DslGrammar } from '../../dsl/types';
import FilterZone from '../FilterZone';

const grammar = {
	fields: [{ key: 'name', type: 'string' }],
	dynamicKey: { detail: 'field', prefix: '' },
} as const satisfies DslGrammar;

const source = {
	dynamicKeys: [],
	valuesByKey: {},
	creatorEmails: [],
};

describe('FilterZone', () => {
	it('offers the Created-by chip when a creator source is given', () => {
		render(
			<FilterZone
				query=""
				grammar={grammar}
				testIdPrefix="things"
				creator={{ options: [{ email: 'ada@example.com', label: 'Ada' }] }}
				source={source}
				onQueryChange={jest.fn()}
			/>,
		);

		expect(screen.getByTestId('things-filter-created-by')).toBeInTheDocument();
		expect(screen.getByTestId('things-filter-updated')).toBeInTheDocument();
	});

	it('drops the Created-by chip for an entity without a creator', () => {
		render(
			<FilterZone
				query=""
				grammar={grammar}
				testIdPrefix="things"
				source={source}
				onQueryChange={jest.fn()}
			/>,
		);

		expect(
			screen.queryByTestId('things-filter-created-by'),
		).not.toBeInTheDocument();
		expect(screen.getByTestId('things-filter-updated')).toBeInTheDocument();
	});

	it('runs the query when a creator is removed with the dropdown closed', async () => {
		const user = userEvent.setup();
		const onQueryChange = jest.fn() as jest.MockedFunction<
			(query: string) => void
		>;
		render(
			<FilterZone
				query="created_by = 'ada@example.com'"
				grammar={grammar}
				testIdPrefix="things"
				creator={{ options: [{ email: 'ada@example.com', label: 'Ada' }] }}
				source={source}
				onQueryChange={onQueryChange}
			/>,
		);

		// antd renders the tag's × aria-hidden.
		await user.click(
			within(screen.getByTitle('Ada')).getByRole('img', {
				name: 'close',
				hidden: true,
			}),
		);

		expect(
			within(screen.getByTestId('things-filter-created-by')).getByRole('combobox'),
		).toHaveAttribute('aria-expanded', 'false');

		expect(onQueryChange).toHaveBeenCalledWith('');
	});

	it('passes the creator search through to the Created-by chip', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onCreatorSearch = jest.fn() as jest.MockedFunction<
			(text: string) => void
		>;
		render(
			<FilterZone
				query=""
				grammar={grammar}
				testIdPrefix="things"
				creator={{
					options: [{ email: 'ada@example.com', label: 'Ada' }],
					searchValue: 'ad',
					onSearch: onCreatorSearch,
					isLoading: false,
				}}
				source={source}
				onQueryChange={jest.fn()}
			/>,
		);
		const creatorInput = within(
			screen.getByTestId('things-filter-created-by'),
		).getByRole('combobox');

		expect(creatorInput).toHaveValue('ad');

		await user.type(creatorInput, 'x');

		expect(onCreatorSearch).toHaveBeenLastCalledWith('adx');
	});
});
