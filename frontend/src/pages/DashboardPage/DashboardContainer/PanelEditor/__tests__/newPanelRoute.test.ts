import { PANEL_TYPES } from 'constants/queryBuilder';
import { deserialize } from 'lib/compositeQuery/serializer';
import type { UrlParts } from 'lib/urlParams/types';
import { readUrl } from 'lib/urlParams/url';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import {
	buildExportPanelLink,
	NEW_PANEL_ID,
	newPanelSearch,
	parseNewPanelKind,
	parseNewPanelTarget,
} from '../newPanelRoute';

describe('newPanelRoute', () => {
	it('round-trips kind + layoutIndex through the new-panel search', () => {
		const search = newPanelSearch('signoz/ListPanel', {
			type: 'section',
			layoutIndex: 2,
		});
		expect(parseNewPanelKind(NEW_PANEL_ID, search)).toBe('signoz/ListPanel');
		expect(parseNewPanelTarget(search)).toStrictEqual({
			type: 'section',
			layoutIndex: 2,
		});
	});

	it.each([
		{ type: 'root' as const },
		{ type: 'newSection' as const, title: 'Errors & 5xx' },
	])('round-trips a $type target', (target) => {
		expect(
			parseNewPanelTarget(newPanelSearch('signoz/TimeSeriesPanel', target)),
		).toStrictEqual(target);
	});

	it('ignores a blank new section title', () => {
		expect(parseNewPanelTarget('?newSection=%20%20')).toBeUndefined();
	});

	it('omits layoutIndex when not provided', () => {
		const search = newPanelSearch('signoz/TimeSeriesPanel');
		expect(parseNewPanelKind(NEW_PANEL_ID, search)).toBe(
			'signoz/TimeSeriesPanel',
		);
		expect(parseNewPanelTarget(search)).toBeUndefined();
	});

	it('returns null for an existing panel id (not the new sentinel)', () => {
		const search = newPanelSearch('signoz/ListPanel');
		expect(parseNewPanelKind('a1b2c3d4-uuid', search)).toBeNull();
	});

	it('returns null when the kind param is missing or unknown', () => {
		expect(parseNewPanelKind(NEW_PANEL_ID, '')).toBeNull();
		expect(
			parseNewPanelKind(NEW_PANEL_ID, '?panelKind=NotARealPanel'),
		).toBeNull();
	});

	describe('buildExportPanelLink', () => {
		const query = { id: 'q1', queryType: 'builder' } as unknown as Query;

		const parseLink = (link: string | null): { path: string; url: UrlParts } => {
			if (link === null) {
				throw new Error('expected a link, got null');
			}
			const parsed = new URL(link, 'http://localhost');
			return { path: parsed.pathname, url: readUrl(parsed) };
		};

		it.each([
			[PANEL_TYPES.TIME_SERIES, 'signoz/TimeSeriesPanel'],
			[PANEL_TYPES.TABLE, 'signoz/TablePanel'],
			[PANEL_TYPES.LIST, 'signoz/ListPanel'],
		])('maps export panel type %s to kind %s', (panelType, expectedKind) => {
			const link = buildExportPanelLink({
				dashboardId: 'dash-1',
				panelType,
				query,
			});
			const { path, url } = parseLink(link);
			expect(path).toBe('/dashboard/dash-1/panel/new');
			expect(url.query.get('panelKind')).toBe(expectedKind);
			expect(parseNewPanelKind(NEW_PANEL_ID, `?${url.query.toString()}`)).toBe(
				expectedKind,
			);
		});

		it('carries the query as a compositeQuery param the reader can decode', () => {
			const link = buildExportPanelLink({
				dashboardId: 'dash-1',
				panelType: PANEL_TYPES.TIME_SERIES,
				query,
			});
			const { url } = parseLink(link);
			expect(deserialize(url)).toStrictEqual(query);
		});

		// Regression: a bare `%`/`+` must survive URL encode/decode intact.
		it('round-trips a filter expression containing % and + literals', () => {
			const expression = "severity_text ILIKE 'Inf%' AND path = 'a+b'";
			const queryWithLiterals = {
				id: 'q1',
				queryType: 'builder',
				builder: {
					queryData: [{ filter: { expression } }],
				},
			} as unknown as Query;
			const link = buildExportPanelLink({
				dashboardId: 'dash-1',
				panelType: PANEL_TYPES.LIST,
				query: queryWithLiterals,
			});
			const { url } = parseLink(link);
			expect(deserialize(url)?.builder?.queryData[0].filter?.expression).toBe(
				expression,
			);
		});

		it('returns null for a panel type with no V2 kind', () => {
			const link = buildExportPanelLink({
				dashboardId: 'dash-1',
				panelType: PANEL_TYPES.EMPTY_WIDGET,
				query,
			});
			expect(link).toBeNull();
		});
	});
});

describe('parseNewPanelKind — kinds without a legacy panel type', () => {
	it('accepts a registered static kind', () => {
		expect(parseNewPanelKind('new', '?panelKind=signoz%2FTextPanel')).toBe(
			'signoz/TextPanel',
		);
	});

	it('still rejects a kind that is not registered', () => {
		expect(parseNewPanelKind('new', '?panelKind=signoz%2FNopePanel')).toBeNull();
	});
});
