import { memo } from 'react';
import { initialQueriesMap } from 'constants/queryBuilder';
import { QueryBuilderValueProvider } from 'providers/QueryBuilder';
import { QUERY_BUILDER_DEFAULTS } from 'providers/queryBuilderDefaults';
import { render, screen } from 'tests/test-utils';
import type { QueryBuilderContextType } from 'types/common/queryBuilder';

import { useGetCurrentQuery } from '../useGetCurrentQuery';
import { useQueryBuilder } from '../useQueryBuilder';
import { useQueryBuilderSelector } from '../useQueryBuilderSelector';

const onRender = jest.fn<void, [string]>();

const PanelTypeReader = memo(function PanelTypeReader(): JSX.Element {
	const { panelType } = useQueryBuilder();
	onRender('panelType');
	return <span data-testid="panel-type">{panelType}</span>;
});

const QueryReader = memo(function QueryReader(): JSX.Element {
	const { currentQuery } = useQueryBuilder();
	onRender('currentQuery');
	return <span data-testid="query-id">{currentQuery.id}</span>;
});

const CountReader = memo(function CountReader(): JSX.Element {
	const names = useQueryBuilderSelector(({ currentQuery }) =>
		currentQuery.builder.queryData.map(({ queryName }) => queryName),
	);
	onRender('selector');
	return <span data-testid="names">{names.join()}</span>;
});

let readCurrentQueryId: () => string;
const HandlerOwner = memo(function HandlerOwner(): null {
	const getCurrentQuery = useGetCurrentQuery();
	readCurrentQueryId = (): string => getCurrentQuery().id;
	onRender('getter');
	return null;
});

function tree(value: QueryBuilderContextType): JSX.Element {
	return (
		<QueryBuilderValueProvider value={value}>
			<PanelTypeReader />
			<QueryReader />
			<CountReader />
			<HandlerOwner />
		</QueryBuilderValueProvider>
	);
}

describe('query builder subscriptions', () => {
	beforeEach(() => {
		onRender.mockClear();
	});

	it('renders only the readers of the field that changed', () => {
		const { rerender } = render(tree(QUERY_BUILDER_DEFAULTS));
		onRender.mockClear();

		rerender(
			tree({
				...QUERY_BUILDER_DEFAULTS,
				currentQuery: { ...initialQueriesMap.metrics, id: 'edited' },
			}),
		);

		expect(screen.getByTestId('query-id')).toHaveTextContent('edited');
		expect(onRender.mock.calls).toStrictEqual([['currentQuery']]);
		expect(readCurrentQueryId()).toBe('edited');
	});

	it('gives a reader that mounts with a change the new value on its first render', () => {
		const { rerender } = render(
			<QueryBuilderValueProvider value={QUERY_BUILDER_DEFAULTS}>
				<span />
			</QueryBuilderValueProvider>,
		);
		const seen: string[] = [];
		function LateReader(): null {
			seen.push(useQueryBuilder().currentQuery.id);
			return null;
		}

		rerender(
			<QueryBuilderValueProvider
				value={{
					...QUERY_BUILDER_DEFAULTS,
					currentQuery: { ...initialQueriesMap.metrics, id: 'edited' },
				}}
			>
				<LateReader />
			</QueryBuilderValueProvider>,
		);

		expect(new Set(seen)).toStrictEqual(new Set(['edited']));
	});
});
