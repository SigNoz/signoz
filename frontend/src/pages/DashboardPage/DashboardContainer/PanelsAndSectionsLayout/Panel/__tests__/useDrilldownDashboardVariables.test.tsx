import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DashboardtypesDynamicVariableSignalDTO } from 'api/generated/services/sigNoz.schemas';
import type { FilterData } from 'container/QueryTable/Drilldown/drilldownUtils';

import DrilldownDashboardVariablesMenu from '../DrilldownMenu/DrilldownDashboardVariablesMenu';
import {
	DrilldownVariableActionKind,
	useDrilldownDashboardVariables,
} from '../hooks/useDrilldownDashboardVariables';

// Fake dashboard variables + runtime selection, mutated per test. `dtoToFormModel` is mocked to
// derive `type` from the plugin kind (like the real adapter), so these DTOs carry the plugin
// discriminant plus the flat form-model fields the hook reads.
let mockVariables: Array<{
	name: string;
	dynamicAttribute?: string;
	multiSelect?: boolean;
	spec: { plugin: { kind: string } };
}> = [];
let mockSelectionMap: Record<string, { value: unknown; allSelected: boolean }> =
	{};

let mockIsEditable = true;
const mockSetVariableValue = jest.fn();
const mockPatchAsync = jest.fn().mockResolvedValue(undefined);

const DYNAMIC_KIND = 'signoz/DynamicVariable';
const QUERY_KIND = 'signoz/QueryVariable';

jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired',
	() => ({
		useDashboardFetchRequired: (): unknown => ({
			dashboard: { spec: { variables: mockVariables } },
			variables: mockVariables,
			refetch: jest.fn(),
		}),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardEditContext',
	() => ({
		useDashboardEditContext: (): unknown => ({
			isEditable: mockIsEditable,
			editDisabledTooltip: 'no edit access',
		}),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardEditContext',
	() => ({
		useDashboardEditContext: (): unknown => ({
			isEditable: mockIsEditable,
			editDisabledTooltip: 'no edit access',
		}),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useOptimisticPatch',
	() => ({
		useOptimisticPatch: (): unknown => ({ patchAsync: mockPatchAsync }),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/store/useDashboardStore',
	() => ({
		useDashboardStore: (selector: (state: unknown) => unknown): unknown =>
			selector({
				dashboardId: 'd1',
				variableValues: { d1: mockSelectionMap },
				setVariableValue: mockSetVariableValue,
			}),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableAdapters',
	() => ({
		dtoToFormModel: (dto: {
			spec?: { plugin?: { kind?: string } };
		}): unknown => ({
			...dto,
			type:
				dto.spec?.plugin?.kind === 'signoz/DynamicVariable' ? 'DYNAMIC' : 'QUERY',
		}),
		formModelToDto: (model: { name: string }): unknown => ({ dto: model.name }),
	}),
);
jest.mock(
	'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableFormModel',
	() => ({
		emptyVariableFormModel: (): unknown => ({}),
	}),
);
jest.mock('components/OverlayScrollbar/OverlayScrollbar', () => ({
	__esModule: true,
	default: ({ children }: { children: React.ReactNode }): JSX.Element => (
		<div>{children}</div>
	),
}));
jest.mock('@signozhq/ui/toast', () => ({
	toast: { success: jest.fn(), danger: jest.fn() },
}));

const filters: FilterData[] = [
	{ filterKey: 'service.name', filterValue: 'frontend', operator: '=' },
];

function renderItems(): void {
	const { result } = renderHook(() =>
		useDrilldownDashboardVariables({
			filters,
			signal: DashboardtypesDynamicVariableSignalDTO.metrics,
			onClose: jest.fn(),
		}),
	);
	render(
		<DrilldownDashboardVariablesMenu
			actions={result.current.actions}
			onBack={jest.fn()}
		/>,
	);
}

describe('useDrilldownDashboardVariables', () => {
	beforeEach(() => {
		mockIsEditable = true;
		jest.clearAllMocks();
		mockVariables = [];
		mockSelectionMap = {};
	});

	it('offers an action per clicked point group-by field', () => {
		const withFields = renderHook(() =>
			useDrilldownDashboardVariables({ filters, onClose: jest.fn() }),
		);
		expect(withFields.result.current.actions).toHaveLength(1);

		const noFields = renderHook(() =>
			useDrilldownDashboardVariables({ filters: [], onClose: jest.fn() }),
		);
		expect(noFields.result.current.actions).toStrictEqual([]);
	});

	it('offers Set — writing an array for a multi-select var so the selector shows it', async () => {
		mockVariables = [
			{
				name: 'svc',
				dynamicAttribute: 'service.name',
				multiSelect: true,
				spec: { plugin: { kind: DYNAMIC_KIND } },
			},
		];
		mockSelectionMap = { svc: { value: ['backend'], allSelected: false } };
		renderItems();

		await userEvent.click(screen.getByTestId('drilldown-var-set'));
		expect(mockSetVariableValue).toHaveBeenCalledWith('d1', 'svc', {
			value: ['frontend'],
			allSelected: false,
		});
	});

	it('offers Set — writing a scalar for a single-select var', async () => {
		mockVariables = [
			{
				name: 'svc',
				dynamicAttribute: 'service.name',
				multiSelect: false,
				spec: { plugin: { kind: DYNAMIC_KIND } },
			},
		];
		mockSelectionMap = { svc: { value: 'backend', allSelected: false } };
		renderItems();

		await userEvent.click(screen.getByTestId('drilldown-var-set'));
		expect(mockSetVariableValue).toHaveBeenCalledWith('d1', 'svc', {
			value: 'frontend',
			allSelected: false,
		});
	});

	it('offers Unset when the matching dynamic var already holds the clicked value', async () => {
		mockVariables = [
			{
				name: 'svc',
				dynamicAttribute: 'service.name',
				multiSelect: true,
				spec: { plugin: { kind: DYNAMIC_KIND } },
			},
		];
		mockSelectionMap = { svc: { value: ['frontend'], allSelected: false } };
		renderItems();

		await userEvent.click(screen.getByTestId('drilldown-var-unset'));
		expect(mockSetVariableValue).toHaveBeenCalledWith('d1', 'svc', {
			value: [],
			allSelected: false,
		});
	});

	it('offers Create disabled with the reason on a dashboard the viewer cannot edit', () => {
		mockVariables = [];
		mockIsEditable = false;
		const { result } = renderHook(() =>
			useDrilldownDashboardVariables({ filters, onClose: jest.fn() }),
		);

		expect(result.current.actions).toMatchObject([
			{
				kind: DrilldownVariableActionKind.Create,
				disabledTooltip: 'no edit access',
			},
		]);
	});

	it('still offers Set on a dashboard the viewer cannot edit', async () => {
		mockVariables = [
			{
				name: 'svc',
				dynamicAttribute: 'service.name',
				multiSelect: true,
				spec: { plugin: { kind: DYNAMIC_KIND } },
			},
		];
		mockSelectionMap = { svc: { value: ['backend'], allSelected: false } };
		mockIsEditable = false;
		renderItems();

		await userEvent.click(screen.getByTestId('drilldown-var-set'));
		expect(mockSetVariableValue).toHaveBeenCalledWith('d1', 'svc', {
			value: ['frontend'],
			allSelected: false,
		});
	});

	it('offers Create and persists a new dynamic variable when none matches', async () => {
		mockVariables = [];
		renderItems();

		await userEvent.click(screen.getByTestId('drilldown-var-create'));
		// Persisted to the spec via the optimistic patch...
		expect(mockPatchAsync).toHaveBeenCalledTimes(1);
		// ...and seeded (as an array — the created var is multi-select) with the clicked value.
		expect(mockSetVariableValue).toHaveBeenCalledWith('d1', 'service.name', {
			value: ['frontend'],
			allSelected: false,
		});
	});

	it('ignores a non-dynamic variable with the same attribute (still offers Create)', () => {
		mockVariables = [
			{
				name: 'svc',
				dynamicAttribute: 'service.name',
				spec: { plugin: { kind: QUERY_KIND } },
			},
		];
		renderItems();

		expect(screen.getByTestId('drilldown-var-create')).toBeInTheDocument();
		expect(screen.queryByTestId('drilldown-var-set')).not.toBeInTheDocument();
	});
});
