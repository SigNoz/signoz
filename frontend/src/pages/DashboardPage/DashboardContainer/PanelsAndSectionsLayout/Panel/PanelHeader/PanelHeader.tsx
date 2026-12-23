import { Fragment, useMemo } from 'react';
import { Info, Loader } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';
import type {
	DashboardtypesPanelDTO,
	Querybuildertypesv5QueryWarnDataDTO as WarningDTO,
} from 'api/generated/services/sigNoz.schemas';
import cx from 'classnames';
import { linkifyText } from 'utils/linkifyText';
import { createStore, useStore } from 'zustand';
import type { PanelTimePreferenceLabel } from 'pages/DashboardPage/DashboardContainer/hooks/resolvePanelTimeWindow';
import { getQueryPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/capabilities';
import type { WarningSourceStore } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelDefinition';
import type { PanelQueryData } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

import type { PanelActionsConfig } from '../Panel';
import PanelActionsMenu from '../PanelActionsMenu/PanelActionsMenu';
import { EMPTY_PANEL_QUERY_DATA } from '../utils/emptyPanelQueryData';
import { usePanelTitle } from '../hooks/usePanelTitle';
import PanelHeaderSearch from './PanelHeaderSearch';
import PanelStatusPopover from '../PanelStatus/PanelStatusPopover';
import {
	panelStatusFromError,
	panelStatusFromMultipleEnabledQueries,
	panelStatusFromWarning,
} from '../PanelStatus/utils';
import styles from './PanelHeader.module.scss';
import { Tooltip } from '@signozhq/ui/tooltip';

interface PanelHeaderBaseProps {
	panelId: string;
	/** The panel itself — its query seeds the menu's "Create Alerts" action. */
	panel: DashboardtypesPanelDTO;
	/** Layout context for move/delete — absent outside editable sectioned mode. */
	panelActions?: PanelActionsConfig;
	/**
	 * Suppress the actions menu entirely — for the editor preview, where
	 * panel-level actions don't apply (some survive their gates without
	 * `panelActions`, so omitting it isn't enough).
	 */
	hideActions?: boolean;
}

interface QueryPanelHeaderProps extends PanelHeaderBaseProps {
	mode: 'query';
	/** The panel's query response — the menu's source for "Download as CSV". */
	data: PanelQueryData;
	/** Background refresh in flight — shows a spinner without blinking the chart. */
	isFetching: boolean;
	/** Latest query error — surfaced as a header error indicator. */
	error?: Error | null;
	/** Non-fatal query warning lifted from the response payload. */
	warning?: WarningDTO;
	/** Per-panel time-preference label; null when it follows the dashboard window. */
	timeLabel?: PanelTimePreferenceLabel | null;
	/** Kind declares header search — renders the box. */
	searchable?: boolean;
	/** Current search term; shell owns it, the renderer applies the filter. */
	searchTerm?: string;
	/** Pushes a new search term up to the shell. */
	onSearchChange?: (value: string) => void;
}

interface StaticPanelHeaderProps extends PanelHeaderBaseProps {
	mode: 'static';
}

type PanelHeaderProps = QueryPanelHeaderProps | StaticPanelHeaderProps;

const NO_SOURCE: WarningSourceStore = createStore(() => ({}));

/** Panel chrome: drag handle, title, refetch + status indicators, actions. */
function PanelHeader(props: PanelHeaderProps): JSX.Element {
	const { panelId, panel, panelActions, hideActions } = props;
	const query = props.mode === 'query' ? props : null;

	const name = usePanelTitle(panel);
	const description = panel.spec.display.description;
	const errorDetail = useMemo(
		() => panelStatusFromError(query?.error),
		[query?.error],
	);

	const warningDetail = useMemo(
		() => panelStatusFromWarning(query?.warning),
		[query?.warning],
	);

	// Client-derived: warn a Number panel that has more than one enabled query (#9512).
	const multiQueryWarningDetail = useMemo(
		() => panelStatusFromMultipleEnabledQueries(panel),
		[panel],
	);

	const queryData = query?.data;
	const definition = getQueryPanelDefinition(panel.spec.plugin.kind);
	const sourceState = useStore(definition?.dataWarningSource ?? NO_SOURCE);
	const dataWarningDetail = useMemo(
		() =>
			queryData ? (definition?.getDataWarning?.(panel, queryData) ?? null) : null,
		// getDataWarning reads sourceState itself.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[queryData, panel, definition, sourceState],
	);

	/**
	 * Hide the entire header when there's no title, description, or status to show,
	 * and the actions menu is suppressed (editor preview).
	 */
	if (
		!name &&
		!description &&
		!errorDetail &&
		!warningDetail &&
		!multiQueryWarningDetail &&
		!dataWarningDetail &&
		hideActions
	) {
		return <Fragment />;
	}

	return (
		<div className={cx(styles.header, 'panel-drag-handle')}>
			<div className={styles.headerLeft}>
				<span className={styles.headerTitle}>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="visible"
						testId="panel-title"
					>
						{name}
					</Typography>
				</span>
				{description && (
					<Tooltip
						title={
							<span className={styles.descriptionTooltip}>
								{linkifyText(description)}
							</span>
						}
					>
						<Info
							className={styles.headerInfoIcon}
							size={14}
							data-testid="panel-header-info-icon"
						/>
					</Tooltip>
				)}
				{query?.isFetching && (
					<Loader
						size={12}
						className={cx('animate-spin', styles.refetchIndicator)}
						data-testid="panel-refetching"
					/>
				)}
			</div>
			{/* `panel-no-drag` opts this region out of the drag handle so clicks hit
			    the controls instead of starting a panel drag. */}
			<div className={cx('panel-no-drag', styles.actions)}>
				{query?.searchable && query.onSearchChange && (
					<PanelHeaderSearch
						value={query.searchTerm ?? ''}
						onChange={query.onSearchChange}
					/>
				)}
				{query?.timeLabel && (
					<Tooltip title={query.timeLabel.full}>
						<span className={styles.timePill} data-testid="panel-time-preference">
							{query.timeLabel.short}
						</span>
					</Tooltip>
				)}
				{errorDetail && <PanelStatusPopover variant="error" detail={errorDetail} />}
				{warningDetail && (
					<PanelStatusPopover variant="warning" detail={warningDetail} />
				)}
				{multiQueryWarningDetail && (
					<PanelStatusPopover
						variant="warning"
						detail={multiQueryWarningDetail}
						testId="panel-status-config-warning"
					/>
				)}
				{dataWarningDetail && (
					<PanelStatusPopover
						variant="warning"
						detail={dataWarningDetail}
						testId="panel-status-data-warning"
					/>
				)}
				{/* Renders nothing when no action survives its gates (kind/role/context). */}
				{!hideActions && (
					<PanelActionsMenu
						panelId={panelId}
						panel={panel}
						data={query?.data ?? EMPTY_PANEL_QUERY_DATA}
						panelActions={panelActions}
					/>
				)}
			</div>
		</div>
	);
}

export default PanelHeader;
