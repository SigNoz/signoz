import { useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import logEvent from 'api/common/logEvent';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import type {
	Coordinates,
	PopoverPosition,
} from 'periscope/components/ContextMenu';
import type {
	DrilldownClickPayload,
	DrilldownContext,
	OpenDrilldownView,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/drilldown';
import { toPanelType } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelKind';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';

import DrilldownAggregateMenu from '../DrilldownMenu/DrilldownAggregateMenu';
import DrilldownBreakoutMenu from '../DrilldownMenu/DrilldownBreakoutMenu';
import DrilldownDashboardVariablesMenu from '../DrilldownMenu/DrilldownDashboardVariablesMenu';
import DrilldownFilterMenu from '../DrilldownMenu/DrilldownFilterMenu';
import { DrilldownView, useDrilldownActions } from './useDrilldownActions';
import { useDrilldownCoordinates } from './useDrilldownCoordinates';

/** Props the panel shell spreads onto `<ContextMenu>`. */
export interface DrilldownContextMenuProps {
	coordinates: Coordinates | null;
	popoverPosition: PopoverPosition | null;
	items: ReactNode;
	onClose: () => void;
}

export interface UseDrilldownResult {
	/** Whether interactive renderers should arm the drill-down click. */
	enableDrillDown: boolean;
	/** Renderer `onClick` handler — opens the menu at the clicked point. */
	onPanelClick: (payload: DrilldownClickPayload) => void;
	contextMenuProps: DrilldownContextMenuProps;
}

export interface UseDrilldownOptions {
	/**
	 * How filter-by-value / breakout hand off the refined query. Defaults to navigating to the View
	 * modal (grid); the View modal passes its own handler so those actions refine the view in place.
	 */
	openDrilldownView?: OpenDrilldownView;
}

/**
 * The context-menu presenter of panel drill-down: a popover at the clicked point, showing the
 * stack the engine has in view (base aggregate menu, group filter menu, breakout picker, variables).
 */
export function useDrilldown(
	panel: DashboardtypesPanelDTO,
	panelId: string,
	options?: UseDrilldownOptions,
): UseDrilldownResult {
	const kind = panel.spec.plugin.kind;
	const panelType = toPanelType(kind);

	const {
		coordinates,
		popoverPosition,
		clickedData: context,
		onClick,
		onClose,
	} = useDrilldownCoordinates<DrilldownContext>();

	const actions = useDrilldownActions({
		panel,
		panelId,
		context,
		openDrilldownView: options?.openDrilldownView,
		onDone: onClose,
	});

	const onPanelClick = useCallback(
		(payload: DrilldownClickPayload): void => {
			void logEvent(DashboardDetailEvents.DrilldownOpened, {
				panelType,
				panelKind: kind,
			});
			onClick(payload.coordinates, payload.context);
		},
		[onClick, panelType, kind],
	);

	const backToMain = useCallback(
		(): void => actions.setView(DrilldownView.Main),
		[actions],
	);

	const items = useMemo<ReactNode>(() => {
		if (!context) {
			return null;
		}
		if (actions.view === DrilldownView.Breakout) {
			return actions.breakout.queryData ? (
				<DrilldownBreakoutMenu
					queryData={actions.breakout.queryData}
					onBreakout={actions.breakout.onBreakout}
					onBack={backToMain}
				/>
			) : null;
		}
		if (actions.view === DrilldownView.Variables) {
			return (
				<DrilldownDashboardVariablesMenu
					actions={actions.variables}
					onBack={backToMain}
				/>
			);
		}
		if (actions.filter.isGroupColumnClick && context.clickedKey) {
			return (
				<DrilldownFilterMenu
					v1Query={actions.v1Query}
					clickedKey={context.clickedKey}
					onFilter={actions.filter.onFilter}
				/>
			);
		}
		return (
			<DrilldownAggregateMenu
				title={actions.title}
				signal={context.signal}
				seriesColor={context.seriesColor}
				isResolving={actions.isResolving}
				links={actions.links}
				canSetDashboardVariables={actions.variables.length > 0}
				onViewLogs={actions.viewLogs}
				onViewTraces={actions.viewTraces}
				onBreakout={(): void => actions.setView(DrilldownView.Breakout)}
				onSetDashboardVariables={(): void =>
					actions.setView(DrilldownView.Variables)
				}
				onOpenLink={actions.openLink}
			/>
		);
	}, [context, actions, backToMain]);

	return {
		enableDrillDown: actions.isEnabled,
		onPanelClick,
		contextMenuProps: {
			coordinates,
			popoverPosition,
			items,
			onClose,
		},
	};
}
