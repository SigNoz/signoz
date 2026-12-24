import {
	type DashboardtypesPanelDTO,
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	type DashboardtypesVariableDTO,
} from 'api/generated/services/sigNoz.schemas';
import { formModelToDto } from 'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableAdapters';
import {
	emptyVariableFormModel,
	type VariableFormModel,
} from 'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableFormModel';
import { useDashboardStore } from 'pages/DashboardPage/DashboardContainer/store/useDashboardStore';
import { AllTheProviders, renderHook } from 'tests/test-utils';

import type { ActionEnvironment } from '../types';
import { useActionEnvironment } from '../useActionEnvironment';

const mockPatchAsync = jest.fn();
let mockVariables: DashboardtypesVariableDTO[] = [];

jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired',
	() => ({
		useDashboardFetchRequired: (): unknown => ({ variables: mockVariables }),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useOptimisticPatch',
	() => ({
		useOptimisticPatch: (): unknown => ({ patchAsync: mockPatchAsync }),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardEditContext',
	() => ({
		useDashboardEditContext: (): unknown => ({ isEditable: true }),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/PanelsAndSectionsLayout/Panel/hooks/useViewPanel',
	() => ({ useViewPanel: (): unknown => ({ openViewWithQuery: jest.fn() }) }),
);

const PANEL: DashboardtypesPanelDTO = {
	kind: DashboardtypesPanelKindDTO.Panel,
	spec: {
		display: { name: 'Requests' },
		plugin: { kind: TimeSeriesKind['signoz/TimeSeriesPanel'], spec: {} },
		queries: [],
		links: [],
	},
};

const SEED = { value: ['frontend'], allSelected: false };

const dynamicVariable = (name: string): VariableFormModel => ({
	...emptyVariableFormModel(),
	name,
	type: 'DYNAMIC',
	multiSelect: true,
	dynamicAttribute: name,
});

function environment(): ActionEnvironment {
	return renderHook(
		() => useActionEnvironment({ panel: PANEL, panelId: 'p1', close: jest.fn() }),
		{ wrapper: AllTheProviders },
	).result.current;
}

const selection = (): unknown =>
	useDashboardStore.getState().variableValues.d1 ?? {};

describe('useActionEnvironment — create a variable', () => {
	beforeEach(() => {
		mockPatchAsync.mockReset().mockResolvedValue(undefined);
		mockVariables = [formModelToDto(dynamicVariable('host.name'))];
		useDashboardStore.setState({ dashboardId: 'd1', variableValues: {} });
	});

	it('patches the dashboard with the new variable after its own, then selects the value', async () => {
		const model = dynamicVariable('service.name');

		await environment().variables.create(model, SEED);

		expect(mockPatchAsync).toHaveBeenCalledTimes(1);
		expect(mockPatchAsync).toHaveBeenCalledWith([
			{
				op: 'add',
				path: '/spec/variables',
				value: [mockVariables[0], formModelToDto(model)],
			},
		]);
		expect(selection()).toStrictEqual({ 'service.name': SEED });
	});

	it('selects nothing when the patch fails', async () => {
		mockPatchAsync.mockRejectedValue(new Error('patch failed'));

		await environment().variables.create(dynamicVariable('service.name'), SEED);

		expect(selection()).toStrictEqual({});
	});

	it('leaves the dashboard alone when a variable has the name already', async () => {
		await environment().variables.create(dynamicVariable('host.name'), SEED);

		expect(mockPatchAsync).not.toHaveBeenCalled();
		expect(selection()).toStrictEqual({});
	});
});
