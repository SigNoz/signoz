import { renderHook } from '@testing-library/react';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { deserialize } from 'lib/compositeQuery/serializer';
import { readUrl } from 'lib/urlParams/url';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { useGetExportToDashboardLink } from '../useGetExportToDashboardLink';

const query = { id: 'q1', queryType: 'builder' } as unknown as Query;
const params = {
	dashboardId: 'dash-1',
	panelType: PANEL_TYPES.TIME_SERIES,
	query,
	widgetId: 'w1',
};

describe('useGetExportToDashboardLink', () => {
	it('builds a V2 panel/new link (ignoring widgetId)', () => {
		const { result } = renderHook(() => useGetExportToDashboardLink());
		const link = result.current(params);

		expect(link?.startsWith('/dashboard/dash-1/panel/new?')).toBe(true);
		const url = readUrl(new URL(link ?? '', 'http://localhost'));
		expect(url.query.get('panelKind')).toBe('signoz/TimeSeriesPanel');
		expect(link).not.toContain('widgetId');
		expect(deserialize(url)).toStrictEqual(query);
	});
});
