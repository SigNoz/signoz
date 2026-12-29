/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	type GetFieldsKeys200,
	type GetFieldsValues200,
	type GetQuickFilters200,
	type ListSavedViews200,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5LogAggregationDTOSignal as LogsSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	Querybuildertypesv5RequestTypeDTO,
	QuickfiltertypesSourceDTO,
	SavedviewtypesPanelTypeDTO,
	SavedviewtypesSchemaVersionDTO,
	SavedviewtypesSourceDTO,
	TelemetrytypesFieldContextDTO,
	TelemetrytypesFieldDataTypeDTO,
	TelemetrytypesSignalDTO,
	type TelemetrytypesTelemetryFieldKeyDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { Time } from 'container/TopNav/DateTimeSelectionV2/types';
import type { AppState } from 'store/reducers';
import type { Warning } from 'types/api';
import type { MetricRangePayloadV5 } from 'types/api/v5/queryRange';

import { quickFiltersResponse } from '@/storybook/msw/__story_mockdata__/quickFilters';
import { queryRangeV5RawResponse } from '@/storybook/msw/__story_mockdata__/queryRange';

import { AuditOutcome, AuditPrincipalType } from '../../types';

export const RELATIVE_TIME: Time = '30m';

const THIRTY_MINUTES_IN_MS = 30 * 60 * 1000;

const NANOSECONDS_IN_MS = 1_000_000;

const ONE_MINUTE_IN_MS = 60 * 1000;

/**
 * `globalTime` defaults its window from `window.location.pathname`, which in a
 * story is the preview's rather than the page's, so the time picker (reading the
 * route) and the queries (reading the store) would ask for different ranges.
 */
export const timeRangeState = (): Partial<AppState> => {
	const now = Date.now();

	return {
		globalTime: {
			minTime: (now - THIRTY_MINUTES_IN_MS) * NANOSECONDS_IN_MS,
			maxTime: now * NANOSECONDS_IN_MS,
			loading: false,
			selectedTime: RELATIVE_TIME,
			isAutoRefreshDisabled: false,
			selectedAutoRefreshInterval: '',
		},
	};
};

export const OUTCOME_MIXES = ['mixed', 'success', 'failure'] as const;

export type OutcomeMix = (typeof OUTCOME_MIXES)[number];

interface Principal {
	id: string;
	email: string;
	type: AuditPrincipalType;
}

const PRINCIPALS: Principal[] = [
	{ id: 'user-001', email: 'alice@acme.com', type: AuditPrincipalType.USER },
	{ id: 'user-002', email: 'bob@acme.com', type: AuditPrincipalType.USER },
	{
		id: 'sa-001',
		email: 'ci-deployer@acme.com',
		type: AuditPrincipalType.SERVICE_ACCOUNT,
	},
	{ id: 'user-003', email: 'carol@acme.com', type: AuditPrincipalType.USER },
];

export const PRINCIPAL_DEFAULT = PRINCIPALS.length;

/** Past the first page of a column filter's values, so its Show More has more to load. */
export const PRINCIPAL_MAX = 60;

/** The named principals first, then generated members. A count of 0 still has one. */
const principalAt = (index: number, count: number): Principal => {
	const slot = index % Math.max(count, 1);
	const ordinal = String(slot + 1).padStart(3, '0');
	return (
		PRINCIPALS[slot] ?? {
			id: `user-${ordinal}`,
			email: `member-${ordinal}@acme.com`,
			type: AuditPrincipalType.USER,
		}
	);
};

export const principalEmails = (count: number): string[] =>
	Array.from(
		{ length: Math.max(count, 1) },
		(_unused, index) => principalAt(index, count).email,
	);

const VERBS = ['create', 'update', 'delete', 'attach', 'detach'] as const;

const RESOURCES = [
	'dashboard',
	'alert-rule',
	'quick-filter',
	'saved-view',
	'user',
	'role',
] as const;

const PAST_TENSE: Record<(typeof VERBS)[number], string> = {
	create: 'created',
	update: 'updated',
	delete: 'deleted',
	attach: 'attached',
	detach: 'detached',
};

const hex = (index: number, length: number): string =>
	index.toString(16).padStart(length, '0');

export const auditLogId = (index: number): string =>
	`01JBQ${hex(9999 - index, 8).toUpperCase()}`;

const FAILURE_EVERY = 4;

const outcomeAt = (index: number, mix: OutcomeMix): AuditOutcome => {
	if (mix === 'success') {
		return AuditOutcome.SUCCESS;
	}
	if (mix === 'failure') {
		return AuditOutcome.FAILURE;
	}

	return index % FAILURE_EVERY === FAILURE_EVERY - 1
		? AuditOutcome.FAILURE
		: AuditOutcome.SUCCESS;
};

export interface AuditEventRow {
	timestamp: string;
	data: {
		id: string;
		timestamp: number;
		body: { message: string };
		event_name: string;
		severity_number: number;
		severity_text: string;
		trace_id: string;
		span_id: string;
		trace_flags: number;
		attributes: Record<string, string>;
		resource: { attributes: Record<string, string> };
		scope: { name: string; version: string; attributes: Record<string, string> };
	};
}

/**
 * Newest first and one minute apart, the order the list requests
 * (`timestamp:desc`) and the order pagination assumes.
 */
export const auditEvent = (
	index: number,
	mix: OutcomeMix,
	endMilli: number,
	principals = PRINCIPAL_DEFAULT,
): AuditEventRow => {
	const principal = principalAt(index, principals);
	const verb = VERBS[index % VERBS.length];
	const resourceKind = RESOURCES[index % RESOURCES.length];
	const resourceId = `${resourceKind}-${hex(index + 1, 3)}-${hex(index * 7919, 6)}`;
	const outcome = outcomeAt(index, mix);
	const failed = outcome === AuditOutcome.FAILURE;
	const timestampMilli = endMilli - index * ONE_MINUTE_IN_MS;
	const actor = `${principal.email} (${principal.id})`;

	return {
		timestamp: new Date(timestampMilli).toISOString(),
		data: {
			id: auditLogId(index),
			timestamp: timestampMilli * NANOSECONDS_IN_MS,
			body: {
				message: failed
					? `${actor} failed to ${verb} ${resourceKind} (${resourceId}): forbidden`
					: `${actor} ${PAST_TENSE[verb]} ${resourceKind} (${resourceId})`,
			},
			event_name: `signoz.audit.${verb}`,
			severity_number: failed ? 17 : 9,
			severity_text: failed ? 'ERROR' : 'INFO',
			trace_id: '',
			span_id: '',
			trace_flags: 0,
			attributes: {
				'signoz.audit.action_category': 'configuration_change',
				'signoz.audit.outcome': outcome,
				'signoz.audit.verb': verb,
				'signoz.organization.id': 'org-signoz',
				'signoz.principal.id': principal.id,
				'signoz.principal.type': principal.type,
				'signoz.principal.email': principal.email,
				'http.request.method': failed ? 'DELETE' : 'POST',
				'http.route': `/api/v1/${resourceKind}s`,
				'http.response.status_code': failed ? '403' : '200',
			},
			resource: {
				attributes: {
					'service.name': 'signoz',
					'signoz.resource.kind': resourceKind,
					'signoz.resource.id': resourceId,
				},
			},
			scope: { name: 'signoz.audit', version: '1', attributes: {} },
		},
	};
};

/** The page asks for 100 rows at a time and pages with `offset`. */
export const AUDIT_PAGE_SIZE = 100;

const AUDIT_WARNING: Warning = {
	code: 'invalid_input',
	message: 'The filter may match fewer events than expected.',
	url: '',
	warnings: [{ message: 'LIKE without a wildcard matches the exact value.' }],
};

const FILTERABLE_FIELDS: Record<string, (row: AuditEventRow) => string> = {
	'signoz.principal.email': (row) =>
		row.data.attributes['signoz.principal.email'],
	event_name: (row) => row.data.event_name,
	'signoz.resource.kind': (row) =>
		row.data.resource.attributes['signoz.resource.kind'],
};

/** `key in ['a', 'b']`, `key IN 'a'` or `key = 'a'`: the clauses the column filters write. */
const CLAUSE = /([\w.]+)\s*(?:\bin\b|=)\s*(?:\[([^\]]*)\]|['"]([^'"]*)['"])/gi;

const unquote = (value: string): string =>
	value.trim().replace(/^['"]|['"]$/g, '');

/**
 * Keeps the rows that match every clause on a filterable field. A key may carry
 * a context prefix (`resource.signoz.resource.kind`).
 */
export const auditRowFilter = (
	expression = '',
): ((row: AuditEventRow) => boolean) => {
	const clauses = [...expression.matchAll(CLAUSE)].flatMap(
		([, key, list, single]) => {
			const name = Object.keys(FILTERABLE_FIELDS).find(
				(field) => key === field || key.endsWith(`.${field}`),
			);
			if (!name) {
				return [];
			}
			const values = list === undefined ? [single] : list.split(',').map(unquote);
			return [{ read: FILTERABLE_FIELDS[name], values }];
		},
	);

	return (row): boolean =>
		clauses.every(({ read, values }) => values.includes(read(row)));
};

export const auditLogsResponse = (
	total: number,
	mix: OutcomeMix,
	{
		warning,
		endMilli,
		offset,
		limit,
		filterExpression,
		principals,
	}: {
		warning: boolean;
		endMilli: number;
		offset: number;
		limit: number;
		filterExpression?: string;
		principals: number;
	},
): MetricRangePayloadV5 => {
	const rows = Array.from({ length: total }, (_unused, index) =>
		auditEvent(index, mix, endMilli, principals),
	)
		.filter(auditRowFilter(filterExpression))
		.slice(offset, offset + limit);

	return queryRangeV5RawResponse(rows, {
		warning: warning ? AUDIT_WARNING : undefined,
	});
};

const { attribute, resource } = TelemetrytypesFieldContextDTO;
const { string: stringType } = TelemetrytypesFieldDataTypeDTO;

const AUDIT_FIELDS: TelemetrytypesTelemetryFieldKeyDTO[] = [
	{
		name: 'event_name',
		fieldContext: TelemetrytypesFieldContextDTO.log,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.audit.outcome',
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.audit.action_category',
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.audit.verb',
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.principal.email',
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.principal.type',
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.resource.kind',
		fieldContext: resource,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.resource.id',
		fieldContext: resource,
		fieldDataType: stringType,
	},
];

export const COLUMN_SETS = ['default', 'custom'] as const;

export type ColumnSet = (typeof COLUMN_SETS)[number];

/**
 * A saved column set: reordered, without the resource id, and with fields the
 * defaults leave out, including the nested `scope.name`.
 */
export const CUSTOM_AUDIT_COLUMNS: TelemetrytypesTelemetryFieldKeyDTO[] = [
	{
		name: 'timestamp',
		signal: TelemetrytypesSignalDTO.logs,
		fieldContext: TelemetrytypesFieldContextDTO.log,
		fieldDataType: TelemetrytypesFieldDataTypeDTO[''],
	},
	{
		name: 'signoz.principal.email',
		signal: TelemetrytypesSignalDTO.logs,
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.audit.verb',
		signal: TelemetrytypesSignalDTO.logs,
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'http.route',
		signal: TelemetrytypesSignalDTO.logs,
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'http.response.status_code',
		signal: TelemetrytypesSignalDTO.logs,
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.resource.kind',
		signal: TelemetrytypesSignalDTO.logs,
		fieldContext: resource,
		fieldDataType: stringType,
	},
	{
		name: 'scope.name',
		signal: TelemetrytypesSignalDTO.logs,
		fieldContext: TelemetrytypesFieldContextDTO.scope,
		fieldDataType: stringType,
	},
	{
		name: 'signoz.audit.outcome',
		signal: TelemetrytypesSignalDTO.logs,
		fieldContext: attribute,
		fieldDataType: stringType,
	},
	{
		name: 'body',
		signal: TelemetrytypesSignalDTO.logs,
		fieldContext: TelemetrytypesFieldContextDTO.log,
		fieldDataType: TelemetrytypesFieldDataTypeDTO[''],
	},
];

export const auditFieldKeysResponse = (
	searchText: string,
): GetFieldsKeys200 => {
	const matches = AUDIT_FIELDS.filter((field) =>
		field.name.includes(searchText.toLowerCase()),
	);

	return {
		status: 'success',
		data: {
			complete: true,
			keys: Object.fromEntries(matches.map((field) => [field.name, [field]])),
		},
	};
};

const STRING_VALUES: Record<string, string[]> = {
	'signoz.audit.outcome': [AuditOutcome.SUCCESS, AuditOutcome.FAILURE],
	'signoz.audit.action_category': ['configuration_change', 'access_control'],
	'signoz.audit.verb': [...VERBS],
	event_name: VERBS.map((verb) => `signoz.audit.${verb}`),
	'signoz.principal.type': [
		AuditPrincipalType.USER,
		AuditPrincipalType.SERVICE_ACCOUNT,
	],
	'signoz.resource.kind': [...RESOURCES],
};

export const auditFieldValuesResponse = (
	name: string,
	searchText: string,
	principals: number,
): GetFieldsValues200 => ({
	status: 'success',
	data: {
		complete: true,
		values: {
			stringValues: (name === 'signoz.principal.email'
				? principalEmails(principals)
				: (STRING_VALUES[name] ?? [])
			).filter((value) => value.toLowerCase().includes(searchText.toLowerCase())),
			numberValues: [],
			relatedValues: [],
		},
	},
});

const QUICK_FILTER_NAMES = [
	'signoz.audit.outcome',
	'signoz.audit.action_category',
	'signoz.resource.kind',
	'signoz.principal.email',
	'signoz.principal.type',
] as const;

export const QUICK_FILTER_MAX = QUICK_FILTER_NAMES.length;

export const auditQuickFiltersResponse = (count: number): GetQuickFilters200 =>
	quickFiltersResponse(
		QuickfiltertypesSourceDTO.audit,
		QUICK_FILTER_NAMES.slice(0, count).map(
			(name) =>
				AUDIT_FIELDS.find(
					(field) => field.name === name,
				) as TelemetrytypesTelemetryFieldKeyDTO,
		),
	);

const VIEWS = [
	{ name: 'Failed changes', createdBy: 'alice@acme.com' },
	{ name: 'Service account activity', createdBy: 'alice@acme.com' },
	{ name: 'Dashboard changes', createdBy: 'bob@acme.com' },
	{ name: 'Role and user changes', createdBy: 'carol@acme.com' },
];

export const SAVED_VIEW_MAX = VIEWS.length;

export const auditSavedViewsResponse = (count: number): ListSavedViews200 => ({
	status: 'success',
	data: VIEWS.slice(0, count).map(({ name, createdBy }, index) => {
		const timestamp = `2026-08-${String(4 + index).padStart(2, '0')}T09:24:11Z`;

		return {
			id: `storybook-audit-view-${index + 1}`,
			name: `storybook-audit-view-${index + 1}`,
			source: SavedviewtypesSourceDTO.audit,
			schemaVersion: SavedviewtypesSchemaVersionDTO.v2,
			createdAt: timestamp,
			createdBy,
			updatedAt: timestamp,
			updatedBy: createdBy,
			spec: {
				displayName: name,
				panelType: SavedviewtypesPanelTypeDTO.list,
				requestType: Querybuildertypesv5RequestTypeDTO.raw,
				queries: [
					{
						type: Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
						spec: { name: 'A', signal: LogsSignal.logs },
					},
				],
			},
		};
	}),
});
