import type { ReactNode } from 'react';
import {
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
} from '@signozhq/noz-client';
import {
	type DashboardtypesGettableDashboardV2DTO,
	DashboardtypesSourceDTO,
	DashboardtypesVariableEnvelopeGithubComSigNozSignozPkgTypesDashboardtypesTextVariableSpecDTOKind as TextVariableKind,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { render } from 'tests/test-utils';

import DashboardContainer from '../index';
import { useDashboardStore } from '../store/useDashboardStore';

jest.mock('../hooks/useResolvedVariables', () => ({
	useResolvedVariables: jest.fn(),
}));
jest.mock('../hooks/useSyncVariablesForSuggestions', () => ({
	useSyncVariablesForSuggestions: jest.fn(),
}));
jest.mock('../hooks/useDashboardStaleCheck', () => ({
	useDashboardStaleCheck: (): object => ({
		showPrompt: false,
		reload: jest.fn(),
		dismiss: jest.fn(),
	}),
}));
jest.mock('../dashboardIcons', () => ({
	resolveDashboardImage: (): string => '',
}));
jest.mock('react-full-screen', () => ({
	FullScreen: ({ children }: { children: ReactNode }): ReactNode => children,
	useFullScreenHandle: (): object => ({ active: false }),
}));
jest.mock('../DashboardPageToolbar', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('../PanelsAndSectionsLayout', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('../components/DashboardPageHeader/DashboardPageHeader', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('../components/LockedIndicator/LockedIndicator', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock(
	'../components/DashboardChangedDialog/DashboardChangedDialog',
	() => ({ __esModule: true, default: (): null => null }),
);
jest.mock('container/TopNav/AutoRefreshV2/AutoRefreshTicker', () => ({
	__esModule: true,
	default: (): null => null,
}));

const DASHBOARD_ID = 'd-123';

function dashboard(
	source: DashboardtypesSourceDTO,
): DashboardtypesGettableDashboardV2DTO {
	return {
		id: DASHBOARD_ID,
		name: DASHBOARD_ID,
		orgId: 'org',
		source,
		locked: false,
		schemaVersion: 'v6',
		tags: [],
		spec: {
			display: { name: 'Checkout overview' },
			duration: '1h',
			layouts: [],
			panels: {},
			variables: [
				{
					kind: TextVariableKind.TextVariable,
					spec: { name: 'env', value: '', display: { name: 'env' } },
				},
			],
		},
	};
}

function snapshot(): PageContextDTO | null {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.dashboarddetail,
		activeViewPath: [],
	});
}

describe('DashboardContainer assistant context', () => {
	beforeEach(() => {
		useDashboardStore.getState().setVariableValues(DASHBOARD_ID, {
			env: { value: 'prod', allSelected: false },
		});
	});

	it('adds the dashboard as root, with its variables', () => {
		render(
			<DashboardContainer
				dashboard={dashboard(DashboardtypesSourceDTO.user)}
				refetch={jest.fn()}
			/>,
			undefined,
			{ initialRoute: `/dashboard/${DASHBOARD_ID}` },
		);

		expect(snapshot()).toMatchObject({
			root: {
				kind: 'dashboard',
				resourceId: DASHBOARD_ID,
				resourceName: 'Checkout overview',
			},
			state: { variableValues: [{ name: 'env', value: 'prod' }] },
		});
	});

	it('leaves the root to the page of a built-in dashboard', () => {
		render(
			<DashboardContainer
				dashboard={dashboard(DashboardtypesSourceDTO.system)}
				refetch={jest.fn()}
			/>,
			undefined,
			{ initialRoute: `/dashboard/${DASHBOARD_ID}` },
		);

		expect(snapshot()?.root).toBeUndefined();
		expect(snapshot()?.state?.variableValues).toStrictEqual([
			{ name: 'env', value: 'prod' },
		]);
	});
});
