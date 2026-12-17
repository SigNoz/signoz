import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import type {
	DrilldownContext,
	OpenDrilldownView,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/drilldown';
import type {
	TooltipActionsRenderArgs,
	TooltipDrilldownRendererProps,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/rendererProps';

import DrilldownTooltipPanel from '../DrilldownMenu/DrilldownTooltipPanel';
import {
	type DrilldownActions,
	useDrilldownActions,
} from './useDrilldownActions';

export interface TooltipDrilldownEngine {
	actions: DrilldownActions;
	/** The docked tooltip reports what it is about; null when it closes. */
	setContext: (context: DrilldownContext | null) => void;
	/** How an action closes the tooltip once it has navigated or applied. */
	registerDismiss: (dismiss: (() => void) | null) => void;
}

interface UseTooltipDrilldownArgs {
	panel: DashboardtypesPanelDTO;
	panelId: string;
	openDrilldownView?: OpenDrilldownView;
}

/**
 * The drilldown engine behind a chart's docked tooltip, handed to the renderer as the
 * actions it renders. The tooltip sets the context as its active row changes; the engine
 * recomputes the actions from it.
 */
export function useTooltipDrilldown({
	panel,
	panelId,
	openDrilldownView,
}: UseTooltipDrilldownArgs): TooltipDrilldownRendererProps {
	const [context, setContext] = useState<DrilldownContext | null>(null);
	const dismissRef = useRef<(() => void) | null>(null);
	const onDone = useCallback((): void => dismissRef.current?.(), []);
	const actions = useDrilldownActions({
		panel,
		panelId,
		context,
		openDrilldownView,
		onDone,
	});
	const registerDismiss = useCallback((dismiss: (() => void) | null): void => {
		dismissRef.current = dismiss;
	}, []);

	return useMemo(
		() => ({
			renderActions: (args: TooltipActionsRenderArgs): ReactNode => (
				<DrilldownTooltipPanel
					{...args}
					actions={actions}
					setContext={setContext}
					registerDismiss={registerDismiss}
				/>
			),
		}),
		[actions, registerDismiss],
	);
}
