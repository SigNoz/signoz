import { initialQueriesMap } from 'constants/queryBuilder';
import { downloadExportData } from 'api/v1/download/downloadExportData';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useExportRawData } from 'hooks/useExportData/useServerExport';
import { act, AllTheProviders, renderHook } from 'tests/test-utils';
import { DataSource } from 'types/common/queryBuilder';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import { AUDIT_FIELD_KEYS } from '../AuditLogs.constants';

jest.mock('api/v1/download/downloadExportData');
jest.mock('hooks/queryBuilder/useQueryBuilder');

const stagedQuery: Query = {
	...initialQueriesMap.logs,
	builder: {
		...initialQueriesMap.logs.builder,
		queryData: initialQueriesMap.logs.builder.queryData.map((queryData) => ({
			...queryData,
			source: 'audit',
		})),
	},
};

interface ExportBody {
	compositeQuery: {
		queries: { spec: { source?: string; selectFields?: { name: string }[] } }[];
	};
}

async function exportWith(clearSelectColumns: boolean): Promise<ExportBody> {
	const { result } = renderHook(
		() => useExportRawData({ dataSource: DataSource.LOGS }),
		{ wrapper: AllTheProviders },
	);

	await act(async () => {
		await result.current.handleExportRawData({
			format: 'csv',
			rowLimit: 10_000,
			clearSelectColumns,
			selectedColumns: clearSelectColumns ? undefined : AUDIT_FIELD_KEYS,
		});
	});

	return jest.mocked(downloadExportData).mock.calls[0][0].body as ExportBody;
}

beforeEach(() => {
	jest.clearAllMocks();
	jest
		.mocked(useQueryBuilder)
		.mockReturnValue({ stagedQuery } as unknown as ReturnType<
			typeof useQueryBuilder
		>);
});

describe('exporting audit logs', () => {
	it('exports from the audit source', async () => {
		const body = await exportWith(true);

		expect(body.compositeQuery.queries[0].spec.source).toBe('audit');
	});

	it('exports the visible columns when Selected is chosen', async () => {
		const body = await exportWith(false);

		expect(
			body.compositeQuery.queries[0].spec.selectFields?.map(({ name }) => name),
		).toStrictEqual(AUDIT_FIELD_KEYS.map(({ name }) => name));
	});

	it('selects no columns when All is chosen', async () => {
		const body = await exportWith(true);

		expect(body.compositeQuery.queries[0].spec.selectFields ?? []).toStrictEqual(
			[],
		);
	});
});
