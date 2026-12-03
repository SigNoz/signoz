import {
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
} from '@signozhq/noz-client';
import {
	type DashboardtypesVariableDTO,
	DashboardtypesVariableEnvelopeGithubComSigNozSignozPkgTypesDashboardtypesTextVariableSpecDTOKind as TextVariableKind,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { useDashboardStore } from '../../store/useDashboardStore';
import { useDashboardAssistantContext } from '../useDashboardAssistantContext';

const DASHBOARD_ID = 'd-123';

function textVariable(name: string): DashboardtypesVariableDTO {
	return {
		kind: TextVariableKind.TextVariable,
		spec: { name, value: '', display: { name } },
	};
}

function snapshot(): PageContextDTO | null {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.dashboarddetail,
		activeViewPath: [],
	});
}

describe('useDashboardAssistantContext', () => {
	beforeEach(() => {
		useDashboardStore.getState().setVariableValues(DASHBOARD_ID, {
			env: { value: 'prod', allSelected: false },
			'service.name': { value: ['checkout', 'cart'], allSelected: false },
			region: { value: null, allSelected: true },
			pending: { value: null, allSelected: false },
			removed: { value: 'stale', allSelected: false },
		});
	});

	it('sends the dashboard as root with the selected values of its current variables, ALL as one marker', () => {
		renderHook(() =>
			useDashboardAssistantContext({
				dashboardId: DASHBOARD_ID,
				title: 'Checkout overview',
				isSystem: false,
				variables: ['env', 'service.name', 'region', 'pending'].map(textVariable),
			}),
		);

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
