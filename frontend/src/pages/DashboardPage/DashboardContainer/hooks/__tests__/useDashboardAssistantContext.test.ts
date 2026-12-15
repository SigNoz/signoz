import {
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
} from '@signozhq/noz-client';
import {
	type DashboardtypesGettableDashboardV2DTO,
	DashboardtypesSourceDTO,
	Querybuildertypesv5VariableTypeDTO as VariableType,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { useDashboardStore } from '../../store/useDashboardStore';
import { useDashboardAssistantContext } from '../useDashboardAssistantContext';

const DASHBOARD_ID = 'd-123';

const dashboard: DashboardtypesGettableDashboardV2DTO = {
	id: DASHBOARD_ID,
	name: DASHBOARD_ID,
	orgId: 'org',
	source: DashboardtypesSourceDTO.user,
	locked: false,
	schemaVersion: 'v6',
	tags: [],
	spec: {
		display: { name: 'Checkout overview' },
		duration: '1h',
		layouts: [],
		panels: {},
		variables: [],
	},
};

function snapshot(): PageContextDTO | null {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.dashboarddetail,
		activeViewPath: [],
	});
}

describe('useDashboardAssistantContext', () => {
	beforeEach(() => {
		const store = useDashboardStore.getState();
		store.setVariableValues(DASHBOARD_ID, {
			'service.name': { value: ['checkout', 'cart'], allSelected: false },
			region: { value: ['us', 'eu'], allSelected: true },
		});
		store.setResolvedVariables(DASHBOARD_ID, {
			env: { type: VariableType.text, value: 'prod' },
			'service.name': { type: VariableType.query, value: ['checkout', 'cart'] },
			region: { type: VariableType.custom, value: ['us', 'eu'] },
		});
	});

	it('sends the dashboard as root with the values its panels run with, ALL as one marker', () => {
		renderHook(() => useDashboardAssistantContext(dashboard));

		expect(snapshot()).toStrictEqual({
			surface: KnownAssistantSurfaceDTO.dashboarddetail,
			root: {
				kind: 'dashboard',
				resourceId: DASHBOARD_ID,
				resourceName: 'Checkout overview',
			},
			state: {
				variableValues: [
					{ name: 'env', value: 'prod' },
					{ name: 'service.name', value: ['checkout', 'cart'] },
					{ name: 'region', value: '__all__' },
				],
			},
		});
	});
});
