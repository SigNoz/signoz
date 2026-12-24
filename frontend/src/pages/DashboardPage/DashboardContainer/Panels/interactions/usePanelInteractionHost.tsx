import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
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
import { hasActions, sourcesForClick } from './providers';
import type { ActionScope } from './providers/types';
import { useDrilldownSources } from './useDrilldownSources';
import type {
	InteractionContext,
	OpenDrilldownView,
	PanelInteractions,
	UsePanelInteractionHostReturn,
} from './types';

import styles from './components/ActionList.module.scss';

const MENU_WIDTH = 300;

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
): UsePanelInteractionHostReturn {
	const { kind } = panel.spec.plugin;
	const { queries } = panel.spec;
	const isDrilldownVisible = useDashboardControl('panelActions.drilldown');
	const scope = useMemo<ActionScope>(() => {
		const queryType = getPanelQueryType(panel);
		return {
			kind,
			hasBuilderQuery:
				!!queryType &&
				isBuilderQueryType(queryType) &&
				getBuilderQueries(queries).some((query) => !query.disabled),
		};
	}, [kind, panel, queries]);
	const sources = useDrilldownSources();
	const isEnabled =
		isDrilldownVisible &&
		getPanelDefinition(kind).actions.drilldown &&
		hasActions(sources, scope);

	const [menuContext, setMenuContext] = useState<InteractionContext | null>(
		null,
	);
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const menuHandle = usePopoverHandle(setIsMenuOpen);
	const menuRef = useRef<HTMLDivElement>(null);
	const closeMenu = useCallback((): void => menuHandle.close(), [menuHandle]);

	// The menu sits at a viewport point, so a scroll or resize would leave it behind
	// the panel it belongs to. Scrolling inside the menu, such as its breakout list,
	// keeps it.
	useEffect((): (() => void) | undefined => {
		if (!isMenuOpen) {
			return undefined;
		}
		const onScroll = (event: Event): void => {
			const isInMenu =
				event.target instanceof Node && menuRef.current?.contains(event.target);
			if (!isInMenu) {
				closeMenu();
			}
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
		if (!isEnabled) {
			return undefined;
		}
		const hasSourcesForClick = (context: InteractionContext): boolean =>
			sourcesForClick(sources, context, scope).length > 0;
		return {
			hasActions: hasSourcesForClick,
			renderActions: (context, onClose): ReactNode =>
				hasSourcesForClick(context) && (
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
				if (hasSourcesForClick(context)) {
					setMenuContext(context);
					menuHandle.showAt(anchor);
				}
			},
		};
	}, [isEnabled, sources, panel, panelId, scope, openView, menuHandle]);

	const menu = (
		<Popover
			handle={menuHandle}
			side="right"
			align="start"
			width={MENU_WIDTH}
			testId="panel-action-menu"
		>
			{menuContext && (
				<div ref={menuRef} className={styles.menu} data-testid="panel-action-menu">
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
