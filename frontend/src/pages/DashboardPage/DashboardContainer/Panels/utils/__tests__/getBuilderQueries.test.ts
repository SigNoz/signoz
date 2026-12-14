import type { DashboardtypesQueryDTO } from 'api/generated/services/sigNoz.schemas';
import {
	TelemetrytypesSignalDTO,
	TelemetrytypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';

import { resolveSignal, resolveSource } from '../getBuilderQueries';

function builderQuery(signal: string, source?: string): DashboardtypesQueryDTO {
	return {
		spec: {
			plugin: { kind: 'signoz/BuilderQuery', spec: { signal, source } },
		},
	} as unknown as DashboardtypesQueryDTO;
}

const promqlQuery = {
	spec: { plugin: { kind: 'signoz/PromQuery', spec: { query: 'up' } } },
} as unknown as DashboardtypesQueryDTO;

describe('resolveSignal', () => {
	const DEFAULT = TelemetrytypesSignalDTO.metrics;

	it("uses the first builder query's signal when present", () => {
		expect(resolveSignal([builderQuery('logs')], DEFAULT)).toBe('logs');
	});

	it('prefers the builder signal over the default', () => {
		expect(resolveSignal([builderQuery('traces')], DEFAULT)).toBe('traces');
	});

	it('stays undefined when queries exist but none are builder queries (PromQL/ClickHouse)', () => {
		expect(resolveSignal([promqlQuery], DEFAULT)).toBeUndefined();
	});
});

describe('resolveSource', () => {
	it("uses the first builder query's source", () => {
		expect(resolveSource([builderQuery('logs', 'audit')])).toBe(
			TelemetrytypesSourceDTO.audit,
		);
	});

	it('stays undefined for a query without a source', () => {
		expect(resolveSource([builderQuery('logs')])).toBeUndefined();
	});

	it('stays undefined without a builder query', () => {
		expect(resolveSource([promqlQuery])).toBeUndefined();
	});
});
