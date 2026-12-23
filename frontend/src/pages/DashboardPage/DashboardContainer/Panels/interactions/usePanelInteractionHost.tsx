import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from 'react';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { isBuilderQueryType } from 'lib/query/builderSlot';
import { useDashboardControl } from 'pages/DashboardPage/DashboardContainer/controls/useDashboardControl';

import { getPanelDefinition } from '../registry';
import { getBuilderQueries } from '../utils/getBuilderQueries';
import { getPanelQueryType } from '../utils/getPanelQueryType';
import PanelActions from './PanelActions';
import { type ActionScope, hasActions, sourcesForClick } from './providers';
import { useDrilldownActions } from './useDrilldownActions';
import type {
	InteractionContext,
	OpenDrilldownView,
	PanelInteractions,
} from './types';

import styles from './components/ActionList.module.scss';

const MENU_WIDTH = 300;

export interface UsePanelInteractionHostResult {
	/** What the renderer arms its clicks with; absent when the panel has no actions. */
	interactions: PanelInteractions | undefined;
	/** The actions menu, rendered by the host beside the panel. */
	menu: ReactNode;
}

/**
 * A host's side of a panel's actions: decides whether the panel has any, lends
 * the renderer a way to show them, and owns the menu for surfaces with no
 * tooltip. The panel has actions when any of the host's action sources applies
 * to it. Every built-in source refines a builder query, so with those PromQL,
 * ClickHouse and a panel whose builder queries are all disabled have none.
 */
export function usePanelInteractionHost(
	panel: DashboardtypesPanelDTO,
	panelId: string,
	options?: { openView?: OpenDrilldownView },
): UsePanelInteractionHostResult {
	const { kind } = panel.spec.plugin;
	const { queries } = panel.spec;
	const isVisible = useDashboardControl('panelActions.drilldown');
	const scope = useMemo<ActionScope>(() => {
		const queryType = getPanelQueryType(panel);
		return {
			panelId,
			kind,
			hasBuilderQuery:
				!!queryType &&
				isBuilderQueryType(queryType) &&
				getBuilderQueries(queries).some((query) => !query.disabled),
		};
	}, [panelId, kind, panel, queries]);
	const sources = useDrilldownActions();
	const enabled =
		isVisible &&
		getPanelDefinition(kind).actions.drilldown &&
		hasActions(sources, scope);

	const [menuContext, setMenuContext] = useState<InteractionContext | null>(
		null,
	);
	const [isMenuOpen, setMenuOpen] = useState(false);
	const menuHandle = usePopoverHandle(setMenuOpen);
	const closeMenu = useCallback((): void => menuHandle.close(), [menuHandle]);

	// The menu sits at a viewport point, so a scroll or resize would leave it behind
	// the panel it belongs to. Scrolling inside the menu, such as its breakout list,
	// keeps it.
	useEffect((): (() => void) | undefined => {
		if (!isMenuOpen) {
			return undefined;
		}
		const onScroll = (event: Event): void => {
			const target = event.target as Element | null;
			if (target?.closest?.('[data-testid="panel-action-menu"]')) {
				return;
			}
			closeMenu();
		};
		window.addEventListener('scroll', onScroll, true);
		window.addEventListener('resize', closeMenu);
		return (): void => {
			window.removeEventListener('scroll', onScroll, true);
			window.removeEventListener('resize', closeMenu);
		};
	}, [isMenuOpen, closeMenu]);
	const openView = options?.openView;

	const interactions = useMemo<PanelInteractions | undefined>(() => {
		if (!enabled) {
			return undefined;
		}
		const answers = (context: InteractionContext): boolean =>
			sourcesForClick(sources, context, scope).length > 0;
		return {
			renderActions: (context, onClose): ReactNode =>
				answers(context) && (
					<PanelActions
						context={context}
						panel={panel}
						panelId={panelId}
						scope={scope}
						openView={openView}
						onClose={onClose}
					/>
				),
			openMenu: (context, anchor): void => {
				if (answers(context)) {
					setMenuContext(context);
					menuHandle.showAt(anchor);
				}
			},
		};
	}, [enabled, sources, panel, panelId, scope, openView, menuHandle]);

	const menu = (
		<Popover
			handle={menuHandle}
			side="right"
			align="start"
			width={MENU_WIDTH}
			testId="panel-action-menu"
		>
			{menuContext && (
				<div className={styles.menu} data-testid="panel-action-menu">
					<PanelActions
						context={menuContext}
						panel={panel}
						panelId={panelId}
						scope={scope}
						openView={openView}
						onClose={closeMenu}
					/>
				</div>
			)}
		</Popover>
	);

	return { interactions, menu };
}
