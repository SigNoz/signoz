import { memo, useState } from 'react';
import { QueryBuilderProvider } from 'providers/QueryBuilder';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import type { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';

import { useQueryBuilder } from '../useQueryBuilder';

function LegendInput({ initialValue }: { initialValue: string }): JSX.Element {
	const [value] = useState(initialValue);
	return <span data-testid="legend">{value}</span>;
}

function AddOns({ query }: { query: IBuilderQuery }): JSX.Element {
	const { handleSetQueryData } = useQueryBuilder();
	const [isOpen, setIsOpen] = useState(false);
	return (
		<>
			<button
				type="button"
				data-testid="open-legend"
				onClick={(): void => {
					handleSetQueryData(0, { ...query, legend: 'prefilled' });
					setIsOpen(true);
				}}
			>
				Legend
			</button>
			{isOpen && <LegendInput initialValue={query.legend} />}
		</>
	);
}

const QueryRow = memo(function QueryRow(): JSX.Element {
	const { currentQuery } = useQueryBuilder();
	return <AddOns query={currentQuery.builder.queryData[0]} />;
});

describe('query edits', () => {
	it('gives a child that mounts with an edit the edited query from its parent', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<QueryBuilderProvider>
				<QueryRow />
			</QueryBuilderProvider>,
		);

		await user.click(screen.getByTestId('open-legend'));

		expect(screen.getByTestId('legend')).toHaveTextContent('prefilled');
	});
});
