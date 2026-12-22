import { useEffect } from 'react';
import { FullScreen, useFullScreenHandle } from 'react-full-screen';

import type { DashboardtypesGettableDashboardV2DTO } from 'api/generated/services/sigNoz.schemas';
import AutoRefreshTicker from 'container/TopNav/AutoRefreshV2/AutoRefreshTicker';

import DashboardPageToolbar from './DashboardPageToolbar';
import PanelsAndSectionsLayout from './PanelsAndSectionsLayout';
import { useResolvedVariables } from './hooks/useResolvedVariables';
import { useSyncVariablesForSuggestions } from './hooks/useSyncVariablesForSuggestions';
import { useDashboardStore } from './store/useDashboardStore';
import type {
	DashboardQuerySource,
	QueryRunner,
} from './store/slices/editContextSlice';
import type { DashboardControlsInput } from './controls/types';
import type {
	DrilldownActionsInput,
	PanelMenuActions,
} from './Panels/interactions';
import { hasVisibleControl } from './controls/dashboardControls';
import { useDashboardControlGroup } from './controls/useDashboardControlGroup';
import styles from './DashboardContainer.module.scss';
import DashboardPageHeader from './components/DashboardPageHeader/DashboardPageHeader';
import LockedIndicator from './components/LockedIndicator/LockedIndicator';
import DashboardChangedDialog from './components/DashboardChangedDialog/DashboardChangedDialog';
import DashboardSettingsDrawer from './components/DashboardSettingsDrawer/DashboardSettingsDrawer';
import { useDashboardStaleCheck } from './hooks/useDashboardStaleCheck';
import { useDashboardDefaultTime } from './hooks/useDashboardDefaultTime';
import { useDashboardAssistantContext } from './hooks/useDashboardAssistantContext';
import { resolveDashboardImage } from 'pages/DashboardPage/DashboardContainer/dashboardIcons';

interface DashboardContainerBaseProps {
	dashboard: DashboardtypesGettableDashboardV2DTO;
	refetch: () => void;
	/** What renders; omitted controls are shown. Writing controls are off when read-only. */
	controls?: DashboardControlsInput;
	/** Runs panel queries; omitted runs them on `query_range`. */
	queryRunner?: QueryRunner;
	/**
	 * The actions a panel click offers in its drilldown menu: a list replacing the
	 * built-in ones (variables, explorers, breakout, links, filter), or a function
	 * that edits them. Omitted offers the built-in ones. Keep it referentially
	 * stable (module-level or memoised): a new one rebuilds every menu.
	 * `controls.panelActions.drilldown` still decides whether a click opens the menu.
	 */
	drilldownActions?: DrilldownActionsInput;
	/**
	 * Items the host adds to each panel's ⋮ menu, after the built-in ones. They
	 * show the menu even when `controls` hide every built-in item. Keep it
	 * referentially stable, like `drilldownActions`.
	 */
	panelMenuActions?: PanelMenuActions;
}

// Patches write the dashboards API entry, so a host's own entry is only read.
type DashboardContainerProps = DashboardContainerBaseProps &
	(
		| {
				/** View-only mount: no edit affordance, no write, no server freshness probe. */
				readOnly: true;
				/** Where the host cached `dashboard`; defaults to the dashboards API entry. */
				querySource?: DashboardQuerySource;
		  }
		| { readOnly?: false; querySource?: undefined }
	);

function DashboardContainer({
	dashboard,
	refetch,
	querySource,
	readOnly = false,
	controls,
	queryRunner,
	drilldownActions,
	panelMenuActions,
}: DashboardContainerProps): JSX.Element | null {
	const spec = dashboard.spec;
	const isTimeInitialized = useDashboardDefaultTime(dashboard.id, spec.duration);
	const image = resolveDashboardImage(dashboard.image);
	const name = spec.display.name;
	// Store is app-level and outlives the page: clear transient variable fetch state on
	// unmount so the next visit doesn't inherit stale states / climbing cycle ids.
	const resetVariableFetch = useDashboardStore((s) => s.resetVariableFetch);
	useEffect(() => resetVariableFetch, [resetVariableFetch]);

	const fullScreenHandle = useFullScreenHandle();

	// Seed during render (not an effect) so the first Panel render already sees the id —
	// useDashboardFetchRequired throws on a missing id. setEditContext self-guards.
	const setEditContext = useDashboardStore((s) => s.setEditContext);
	setEditContext({
		dashboardId: dashboard.id,
		refetch,
		querySource,
		readOnly,
		controls,
		queryRunner,
		drilldownActions,
		panelMenuActions,
	});

	// Resolve the variable selection into the V5 query payload and publish it to
	// the store, so each panel's query substitutes the bar's selected values.
	useResolvedVariables(dashboard);

	// Publish variables to the shared store so the query builder autocomplete
	// suggests them ($variable) in the panel editor and dashboards-page builder.
	useSyncVariablesForSuggestions(dashboard);

	useDashboardAssistantContext(dashboard);

	const staleCheck = useDashboardStaleCheck(dashboard, refetch, {
		enabled: !readOnly,
	});
	const hasHeader = hasVisibleControl(useDashboardControlGroup('header'));

	if (!isTimeInitialized) {
		return null;
	}

	// In full screen show only the sections and panels — the header/toolbar chrome
	// is hidden for a clean presentation view (exit with Esc).
	return (
		<FullScreen handle={fullScreenHandle}>
			<div className={styles.container}>
				{fullScreenHandle.active ? (
					// The hidden toolbar owns the auto-refresh timer.
					<AutoRefreshTicker />
				) : (
					<>
						{hasHeader && <DashboardPageHeader title={name} image={image} />}
						<DashboardPageToolbar dashboard={dashboard} handle={fullScreenHandle} />
					</>
				)}
				<PanelsAndSectionsLayout layouts={spec.layouts} panels={spec.panels} />
				{!!dashboard.locked && !readOnly && <LockedIndicator />}
				{!readOnly && <DashboardSettingsDrawer dashboard={dashboard} />}
				<DashboardChangedDialog
					open={staleCheck.showPrompt}
					onReload={staleCheck.reload}
					onDismiss={staleCheck.dismiss}
				/>
			</div>
		</FullScreen>
	);
}

export default DashboardContainer;
