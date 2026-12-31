import { rawRowToAuditLog } from '../rawRowToAuditLog';

describe('rawRowToAuditLog', () => {
	it('defaults the maps a narrowed query leaves out', () => {
		const log = rawRowToAuditLog({
			timestamp: '2026-01-01T00:00:00Z',
			data: { id: 'log-1', 'signoz.audit.action': 'create' },
		});

		expect(log).toStrictEqual({
			id: 'log-1',
			'signoz.audit.action': 'create',
			date: '2026-01-01T00:00:00Z',
			attributes: {},
			resource: {},
		});
		// The drawer lists keys in this order.
		expect(Object.keys(log)).toStrictEqual([
			'id',
			'signoz.audit.action',
			'attributes',
			'resource',
			'date',
		]);
	});

	it('lifts resource attributes one level', () => {
		const log = rawRowToAuditLog({
			data: { resource: { attributes: { 'signoz.resource.kind': 'dashboard' } } },
		});

		expect(log.resource).toStrictEqual({ 'signoz.resource.kind': 'dashboard' });
	});
});
