import {
	getResourcePanel,
	getResourceVerbs,
	RESOURCE_ORDER,
	supportsOnlySelected,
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

describe('cloud-integration permissions in the roles editor', () => {
	it('lists cloud-integration as Cloud Integrations', () => {
		expect(RESOURCE_ORDER).toContain('cloud-integration');
		expect(getResourcePanel('cloud-integration').label).toBe(
			'Cloud Integrations',
		);
	});

	it('offers every verb but attach and detach for cloud-integration', () => {
		expect([...getResourceVerbs('cloud-integration')].sort()).toStrictEqual([
			'create',
			'delete',
			'list',
			'read',
			'update',
		]);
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

describe('field permissions in the roles editor', () => {
	it.each([
		['logs-field', 'Log Fields'],
		['traces-field', 'Trace Fields'],
		['metrics-field', 'Metric Fields'],
		['audit-logs-field', 'Audit Log Fields'],
		['meter-metrics-field', 'Meter Metric Fields'],
	] as const)('lists %s as %s', (resource, label) => {
		expect(RESOURCE_ORDER).toContain(resource);
		expect(getResourcePanel(resource).label).toBe(label);
		expect(getResourceVerbs(resource)).toContain('read');
	});

	it.each([
		'logs-field',
		'traces-field',
		'metrics-field',
		'audit-logs-field',
		'meter-metrics-field',
	] as const)('does not offer only selected for %s', (resource) => {
		expect(supportsOnlySelected(resource, 'read')).toBe(false);
		expect(supportsOnlySelected(resource, 'update')).toBe(false);
	});

	it('still offers only selected for a resource with instances', () => {
		expect(supportsOnlySelected('dashboard', 'read')).toBe(true);
	});

	it('offers only list, read and update for the audit and meter field kinds', () => {
		expect([...getResourceVerbs('audit-logs-field')].sort()).toStrictEqual([
			'list',
			'read',
			'update',
		]);
		expect([...getResourceVerbs('meter-metrics-field')].sort()).toStrictEqual([
			'list',
			'read',
			'update',
		]);
	});
});
