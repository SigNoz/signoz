import { ReactNode } from 'react';
import { VirtuosoMockContext } from 'react-virtuoso';
import { render, RenderResult } from '@testing-library/react';
import { NuqsTestingAdapter, OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import { TableLayoutProvider } from 'tests/TableLayoutProvider';

import TanStackTable from '../index';
import type { TableColumnDef, TanStackTableProps } from '../types';

// NOTE: Test files importing this utility must add this mock at the top of their file:
// jest.mock('hooks/useDarkMode', () => ({ useIsDarkMode: (): boolean => false }));

// Default test data types
export type TestRow = { id: string; name: string; value: number };

export const defaultColumns: TableColumnDef<TestRow>[] = [
	{
		id: 'id',
		header: 'ID',
		accessorKey: 'id',
		enableSort: true,
		cell: ({ value }): string => String(value),
	},
	{
		id: 'name',
		header: 'Name',
		accessorKey: 'name',
		cell: ({ value }): string => String(value),
	},
	{
		id: 'value',
		header: 'Value',
		accessorKey: 'value',
		enableSort: true,
		cell: ({ value }): string => String(value),
	},
];

export const defaultData: TestRow[] = [
	{ id: '1', name: 'Item 1', value: 100 },
	{ id: '2', name: 'Item 2', value: 200 },
	{ id: '3', name: 'Item 3', value: 300 },
];

export type RenderTanStackTableOptions<T, TItemKey = string> = {
	props?: Partial<TanStackTableProps<T, TItemKey>>;
	queryParams?: Record<string, string>;
	onUrlUpdate?: OnUrlUpdateFunction;
};

export function renderTanStackTable<T = TestRow, TItemKey = string>(
	options: RenderTanStackTableOptions<T, TItemKey> = {},
): RenderResult {
	const { props = {}, queryParams, onUrlUpdate } = options;

	const mergedProps = {
		data: defaultData as unknown as T[],
		columns: defaultColumns as unknown as TableColumnDef<T>[],
		...props,
	} as TanStackTableProps<T, TItemKey>;

	return render(
		<NuqsTestingAdapter searchParams={queryParams} onUrlUpdate={onUrlUpdate}>
			<VirtuosoMockContext.Provider
				value={{ viewportHeight: 500, itemHeight: 50 }}
			>
				<TableLayoutProvider viewportHeight={500} rowHeight={50}>
					<TanStackTable<T, TItemKey> {...mergedProps} />
				</TableLayoutProvider>
			</VirtuosoMockContext.Provider>
		</NuqsTestingAdapter>,
	);
}

// Helper to wrap any component with test providers (for unit tests)
export function renderWithProviders(
	ui: ReactNode,
	options: {
		queryParams?: Record<string, string>;
		onUrlUpdate?: OnUrlUpdateFunction;
	} = {},
): RenderResult {
	const { queryParams, onUrlUpdate } = options;

	return render(<>{ui}</>, {
		wrapper: ({ children }: { children?: ReactNode }): JSX.Element => (
			<NuqsTestingAdapter searchParams={queryParams} onUrlUpdate={onUrlUpdate}>
				<VirtuosoMockContext.Provider
					value={{ viewportHeight: 500, itemHeight: 50 }}
				>
					<TableLayoutProvider viewportHeight={500} rowHeight={50}>
						{children}
					</TableLayoutProvider>
				</VirtuosoMockContext.Provider>
			</NuqsTestingAdapter>
		),
	});
}
