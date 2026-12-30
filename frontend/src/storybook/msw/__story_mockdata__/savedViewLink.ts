/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { rest, type RestHandler } from 'msw';

import { choiceControl } from '@/storybook/controls/controls';
import {
	SavedviewtypesSchemaVersionDTO,
	SavedviewtypesSourceDTO,
	type GetSavedView200,
	type SavedviewtypesSavedViewDTO,
} from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';
import {
	initialQueriesMap,
	initialQueryAIWithType,
	initialQueryMeterWithType,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { toSavedViewSpec } from 'container/SavedViews/utils/toSavedViewSpec';
import { clearSerializedParams } from 'lib/compositeQuery/serializer';
import { buildUrl, readUrl } from 'lib/urlParams/url';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

export const SAVED_VIEW_LINKS = [
	'none',
	'opening',
	'loaded',
	'failed',
] as const;

export type SavedViewLink = (typeof SAVED_VIEW_LINKS)[number];

const VIEW_ID = 'storybook-linked-view';

const filtered = (
	base: Query,
	expression: string,
	source?: 'audit',
): Query => ({
	...base,
	builder: {
		...base.builder,
		queryData: base.builder.queryData.map((queryData) => ({
			...queryData,
			filter: { expression },
			...(source && { source }),
		})),
	},
});

const VIEW_QUERY: Record<SavedviewtypesSourceDTO, Query> = {
	logs: filtered(initialQueriesMap.logs, "severity_text = 'ERROR'"),
	traces: filtered(initialQueriesMap.traces, 'has_error = true'),
	metrics: filtered(initialQueriesMap.metrics, "service.name = 'checkout'"),
	meter: initialQueryMeterWithType,
	audit: filtered(
		initialQueriesMap.logs,
		"signoz.audit.outcome = 'failure'",
		'audit',
	),
	ai_observability: filtered(initialQueryAIWithType, 'has_error = true'),
};

const linkedView = (
	source: SavedviewtypesSourceDTO,
): SavedviewtypesSavedViewDTO => ({
	id: VIEW_ID,
	name: VIEW_ID,
	source,
	schemaVersion: SavedviewtypesSchemaVersionDTO.v2,
	createdAt: '2026-09-02T08:30:00Z',
	createdBy: 'priya@signoz.io',
	updatedAt: '2026-10-14T11:42:00Z',
	updatedBy: 'priya@signoz.io',
	spec: toSavedViewSpec({
		query: VIEW_QUERY[source],
		panelType:
			source === SavedviewtypesSourceDTO.metrics ||
			source === SavedviewtypesSourceDTO.meter
				? PANEL_TYPES.TIME_SERIES
				: PANEL_TYPES.LIST,
		displayName: 'Shared by link',
	}),
});

const control = choiceControl<SavedViewLink>('Saved view link', {
	group: 'Saved view link',
	description:
		'Opens the explorer from a copied saved view link: `opening` holds the view fetch, `loaded` answers it, `failed` answers 404.',
	options: SAVED_VIEW_LINKS,
	value: 'none',
});

// Shown only on `OpeningSavedView`: the loader takes away what plays click.
export const savedViewLinkControl: typeof control = {
	...control,
	argType: {
		...control.argType,
		table: { ...control.argType.table, disable: true },
	},
};

export const showSavedViewLinkControl = {
	savedViewLink: { table: { disable: false } },
};

/** A copied link names the view and the time range, not the query. */
export const savedViewLinkRoute = (
	route: string,
	link: SavedViewLink,
): string => {
	if (link === 'none') {
		return route;
	}

	const { pathname, search, hash } = new URL(route, 'http://localhost');
	const url = readUrl({ search, hash });
	clearSerializedParams(url);
	url.query.delete(QueryParams.panelTypes);
	url.query.delete(QueryParams.selectedExplorerView);
	url.query.set(QueryParams.viewKey, JSON.stringify(VIEW_ID));

	return buildUrl(pathname, url);
};

export const savedViewLinkHandler = (
	link: SavedViewLink,
	source: SavedviewtypesSourceDTO,
): RestHandler =>
	rest.get(
		`http://localhost/api/v2/saved_views/${VIEW_ID}`,
		(_req, res, ctx) => {
			if (link === 'opening') {
				return res(ctx.delay('infinite'));
			}

			if (link === 'failed') {
				return res(
					ctx.status(404),
					ctx.json({
						status: 'error',
						error: { code: 'not_found', message: 'view not found' },
					}),
				);
			}

			const body: GetSavedView200 = {
				status: 'success',
				data: linkedView(source),
			};

			return res(ctx.status(200), ctx.json(body));
		},
	);
