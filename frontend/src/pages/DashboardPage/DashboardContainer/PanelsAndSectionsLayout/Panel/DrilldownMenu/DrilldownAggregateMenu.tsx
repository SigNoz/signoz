import {
	Braces,
	ChartBar,
	DraftingCompass,
	Link,
	Loader,
	ScrollText,
} from '@signozhq/icons';
import ContextMenu from 'periscope/components/ContextMenu';
import type { DrilldownContext } from 'pages/DashboardPage/DashboardContainer/Panels/types/drilldown';

import type { DrilldownLink } from '../hooks/useDrilldownActions';

import styles from './DrilldownAggregateMenu.module.scss';

interface DrilldownAggregateMenuProps {
	title: string;
	signal: DrilldownContext['signal'];
	/** Tints the header label and the item icons. */
	seriesColor?: string;
	/** While dashboard variables resolve, the actions show a spinner and are disabled. */
	isResolving?: boolean;
	/** Auto links from the clicked point and the panel's context links, resolved. */
	links: DrilldownLink[];
	/** Whether the clicked point exposes group-by fields to bind to dashboard variables. */
	canSetDashboardVariables: boolean;
	onViewLogs: () => void;
	onViewTraces: () => void;
	onBreakout: () => void;
	/** Open the Dashboard Variables submenu (set/unset/create from the clicked value). */
	onSetDashboardVariables: () => void;
	onOpenLink: (link: DrilldownLink) => void;
}

/**
 * The base aggregate drill-down menu: tinted header + View in Logs/Traces, Breakout, and the
 * panel's links. Presentational: every value and action comes from the drilldown engine.
 * Metrics is omitted — V1 surfaces only Logs/Traces.
 */
function DrilldownAggregateMenu({
	title,
	signal,
	seriesColor,
	isResolving = false,
	links,
	canSetDashboardVariables,
	onViewLogs,
	onViewTraces,
	onBreakout,
	onSetDashboardVariables,
	onOpenLink,
}: DrilldownAggregateMenuProps): JSX.Element {
	const tinted = (icon: JSX.Element): JSX.Element =>
		isResolving ? (
			<Loader className="animate-spin" size={16} color={seriesColor} />
		) : (
			<span style={{ color: seriesColor }}>{icon}</span>
		);

	return (
		<>
			<ContextMenu.Header>
				<div className={styles.signal}>{signal}</div>
				<div className={styles.label} style={{ color: seriesColor }}>
					{title}
				</div>
			</ContextMenu.Header>
			{canSetDashboardVariables && (
				<ContextMenu.Item
					icon={
						<span style={{ color: seriesColor }}>
							<Braces size={16} />
						</span>
					}
					onClick={onSetDashboardVariables}
				>
					<span data-testid="drilldown-dashboard-variables">
						Dashboard Variables
					</span>
				</ContextMenu.Item>
			)}
			<ContextMenu.Item
				icon={tinted(<ScrollText size={16} />)}
				onClick={onViewLogs}
				disabled={isResolving}
			>
				<span data-testid="drilldown-view-logs">View in Logs</span>
			</ContextMenu.Item>
			<ContextMenu.Item
				icon={tinted(<DraftingCompass size={16} />)}
				onClick={onViewTraces}
				disabled={isResolving}
			>
				<span data-testid="drilldown-view-traces">View in Traces</span>
			</ContextMenu.Item>
			<ContextMenu.Item
				icon={
					<span style={{ color: seriesColor }}>
						<ChartBar size={16} />
					</span>
				}
				onClick={onBreakout}
			>
				<span data-testid="drilldown-breakout">Breakout by ..</span>
			</ContextMenu.Item>
			{links.map((link) => (
				<ContextMenu.Item
					key={link.id}
					icon={<Link size={16} color={seriesColor} />}
					onClick={(): void => onOpenLink(link)}
				>
					<span data-testid="drilldown-context-link">{link.label}</span>
				</ContextMenu.Item>
			))}
		</>
	);
}

export default DrilldownAggregateMenu;
