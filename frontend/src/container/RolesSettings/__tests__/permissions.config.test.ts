import {
	getResourcePanel,
	getResourceVerbs,
	RESOURCE_ORDER,
} from '../permissions.config';

describe('ingestion permissions in the roles editor', () => {
	it('lists both entities', () => {
		expect(RESOURCE_ORDER).toContain('ingestion-key');
		expect(RESOURCE_ORDER).toContain('ingestion-limit');
		expect(getResourcePanel('ingestion-key').label).toBe('Ingestion Keys');
		expect(getResourcePanel('ingestion-limit').label).toBe('Ingestion Limits');
	});

	it('offers every metaresource verb for ingestion-key', () => {
		expect([...getResourceVerbs('ingestion-key')].sort()).toStrictEqual([
			'attach',
			'create',
			'delete',
			'detach',
			'list',
			'read',
			'update',
		]);
	});

	it('offers no attach or detach for ingestion-limit', () => {
		expect([...getResourceVerbs('ingestion-limit')].sort()).toStrictEqual([
			'create',
			'delete',
			'list',
			'read',
			'update',
		]);
	});
});

describe('audit-logs permissions in the roles editor', () => {
	it('lists audit-logs with read-only verb', () => {
		expect(RESOURCE_ORDER).toContain('audit-logs');
		expect(getResourcePanel('audit-logs').label).toBe('Audit Logs');
		expect([...getResourceVerbs('audit-logs')]).toStrictEqual(['read']);
	});
});

describe('deployment-host permissions in the roles editor', () => {
	it('lists deployment-host as Workspace URLs', () => {
		expect(RESOURCE_ORDER).toContain('deployment-host');
		expect(getResourcePanel('deployment-host').label).toBe('Workspace URLs');
	});

	it('offers only list and update for deployment-host', () => {
		expect([...getResourceVerbs('deployment-host')].sort()).toStrictEqual([
			'list',
			'update',
		]);
	});
});
