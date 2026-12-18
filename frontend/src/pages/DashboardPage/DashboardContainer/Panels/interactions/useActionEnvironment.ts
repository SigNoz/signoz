import { useCallback, useMemo } from 'react';
// eslint-disable-next-line no-restricted-imports -- global time still lives in redux
import { useSelector } from 'react-redux';
import { toast } from '@signozhq/ui/toast';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { foldAISlot, toSlotQuery } from 'lib/query/builderSlot';
import {
	dtoToFormModel,
	formModelToDto,
} from 'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/variableAdapters';
import { buildVariablesPatch } from 'pages/DashboardPage/DashboardContainer/DashboardSettings/Variables/utils/variablePatchOps';
import { useDashboardEditContext } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardEditContext';
import { useDashboardFetchRequired } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired';
import { useOptimisticPatch } from 'pages/DashboardPage/DashboardContainer/hooks/useOptimisticPatch';
import { useViewPanel } from 'pages/DashboardPage/DashboardContainer/PanelsAndSectionsLayout/Panel/hooks/useViewPanel';
import { fromPerses } from 'pages/DashboardPage/DashboardContainer/queryV5/persesQueryAdapters';
import { selectVariableValues } from 'pages/DashboardPage/DashboardContainer/store/slices/variableSelectionSlice';
import { useDashboardStore } from 'pages/DashboardPage/DashboardContainer/store/useDashboardStore';
import type { AppState } from 'store/reducers';
import type { GlobalReducer } from 'types/reducer/globalTime';
import { openInNewTab } from 'utils/navigation';

import { toPanelType } from '../types/panelKind';
import type { ActionEnvironment, OpenDrilldownView } from './types';
import { useResolvedPanelQuery } from './useResolvedPanelQuery';

interface UseActionEnvironmentArgs {
	panel: DashboardtypesPanelDTO;
	panelId: string;
	/** Defaults to opening the View modal; the modal refines in place. */
	openView?: OpenDrilldownView;
	close: () => void;
}

/** Everything the providers need, read from the app only while the actions show. */
export function useActionEnvironment({
	panel,
	panelId,
	openView,
	close,
}: UseActionEnvironmentArgs): ActionEnvironment {
	const panelType = toPanelType(panel.spec.plugin.kind);
	const { queries, links } = panel.spec;
	const slotQuery = useMemo(
		() => fromPerses(queries, panelType),
		[queries, panelType],
	);
	const query = useMemo(() => foldAISlot(slotQuery), [slotQuery]);
	const { resolvedQuery, isResolving } = useResolvedPanelQuery(
		panel,
		panelId,
		query,
	);

	const { openViewWithQuery } = useViewPanel();
	const open = openView ?? openViewWithQuery;
	// The actions refine the request shape; the View edits the panel's own slots.
	const openSlotView = useCallback<OpenDrilldownView>(
		(viewPanelId, refined, viewPanelType) =>
			open(viewPanelId, toSlotQuery(refined, slotQuery), viewPanelType),
		[open, slotQuery],
	);

	const { safeNavigate } = useSafeNavigate();
	const { minTime, maxTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const dashboardId = useDashboardStore((state) => state.dashboardId);
	const selection = useDashboardStore(selectVariableValues(dashboardId));
	const setVariableValue = useDashboardStore((state) => state.setVariableValue);
	const { variables } = useDashboardFetchRequired();
	const { patchAsync } = useOptimisticPatch();
	const { isEditable, editDisabledTooltip } = useDashboardEditContext();
	const all = useMemo(() => variables.map(dtoToFormModel), [variables]);

	return useMemo<ActionEnvironment>(
		() => ({
			panelType,
			links,
			query,
			resolvedQuery,
			isResolving,
			openView: openSlotView,
			navigate: (url, newTab): void => safeNavigate(url, { newTab }),
			openUrl: openInNewTab,
			timeRange: {
				startMs: Math.floor(minTime / 1e6),
				endMs: Math.floor(maxTime / 1e6),
			},
			variables: {
				all,
				selection,
				setSelection: (name, next): void =>
					setVariableValue(dashboardId, name, next),
				create: async (model, initial): Promise<void> => {
					if (all.some((variable) => variable.name === model.name)) {
						toast.danger(`Variable "${model.name}" already exists`, {
							action: { label: 'Dismiss' },
						});
						return;
					}
					try {
						await patchAsync(
							buildVariablesPatch([...variables, formModelToDto(model)]),
						);
						setVariableValue(dashboardId, model.name, initial);
						toast.success(`Created variable "${model.name}"`);
					} catch {
						toast.danger('Failed to create variable', {
							action: { label: 'Dismiss' },
						});
					}
				},
				isEditable,
				editDisabledTooltip,
			},
			close,
		}),
		[
			panelType,
			links,
			query,
			resolvedQuery,
			isResolving,
			openSlotView,
			safeNavigate,
			minTime,
			maxTime,
			all,
			selection,
			setVariableValue,
			dashboardId,
			variables,
			patchAsync,
			isEditable,
			editDisabledTooltip,
			close,
		],
	);
}
