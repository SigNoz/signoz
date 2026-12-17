import { useEffect, type CSSProperties } from 'react';
import {
	ArrowRight,
	Braces,
	ChartBar,
	DraftingCompass,
	Link,
	Loader,
	ScrollText,
} from '@signozhq/icons';
import type { TooltipActionsRenderArgs } from 'pages/DashboardPage/DashboardContainer/Panels/types/rendererProps';

import { DrilldownView } from '../hooks/useDrilldownActions';
import type { TooltipDrilldownEngine } from '../hooks/useTooltipDrilldown';
import DrilldownBreakoutMenu from './DrilldownBreakoutMenu';
import DrilldownDashboardVariablesMenu from './DrilldownDashboardVariablesMenu';

import styles from './DrilldownTooltipPanel.module.scss';

interface ActionRowProps {
	icon: JSX.Element;
	label: string;
	testId: string;
	disabled?: boolean;
	onClick: () => void;
}

function ActionRow({
	icon,
	label,
	testId,
	disabled,
	onClick,
}: ActionRowProps): JSX.Element {
	return (
		<button
			type="button"
			className={styles.action}
			disabled={disabled}
			onClick={onClick}
			data-testid={testId}
		>
			<span className={styles.actionIcon}>{icon}</span>
			<span className={styles.actionLabel}>{label}</span>
			<ArrowRight size={14} className={styles.actionArrow} aria-hidden="true" />
		</button>
	);
}

type DrilldownTooltipPanelProps = TooltipActionsRenderArgs &
	TooltipDrilldownEngine;

/**
 * The drilldown actions inside a docked chart tooltip, for the active series. Tells the
 * engine which series the tooltip is about and renders what it resolves.
 */
export default function DrilldownTooltipPanel({
	context,
	seriesColor,
	dismiss,
	actions,
	setContext,
	registerDismiss,
}: DrilldownTooltipPanelProps): JSX.Element | null {
	useEffect(() => {
		registerDismiss(dismiss);
		setContext(context);
		return (): void => {
			setContext(null);
			registerDismiss(null);
		};
	}, [setContext, registerDismiss, dismiss, context]);

	if (!actions.context) {
		return null;
	}
	const tint = { '--series-color': seriesColor } as CSSProperties;
	const spinner = <Loader className="animate-spin" size={16} />;

	return (
		<div
			className={styles.panel}
			style={tint}
			data-view={actions.view}
			data-testid="drilldown-tooltip-panel"
		>
			{actions.view === DrilldownView.Breakout && actions.breakout.queryData && (
				<DrilldownBreakoutMenu
					queryData={actions.breakout.queryData}
					onBreakout={actions.breakout.onBreakout}
					onBack={(): void => actions.setView(DrilldownView.Main)}
				/>
			)}
			{actions.view === DrilldownView.Variables && (
				<DrilldownDashboardVariablesMenu
					actions={actions.variables}
					onBack={(): void => actions.setView(DrilldownView.Main)}
				/>
			)}
			{actions.view === DrilldownView.Main && (
				<>
					<div className={styles.header} data-testid="drilldown-tooltip-title">
						<span className={styles.swatch} />
						<span className={styles.title} title={actions.title}>
							{actions.title}
						</span>
					</div>
					{actions.variables.length > 0 && (
						<ActionRow
							icon={<Braces size={16} />}
							label="Dashboard variables"
							testId="drilldown-dashboard-variables"
							onClick={(): void => actions.setView(DrilldownView.Variables)}
						/>
					)}
					<ActionRow
						icon={actions.isResolving ? spinner : <ScrollText size={16} />}
						label="View in Logs"
						testId="drilldown-view-logs"
						disabled={actions.isResolving}
						onClick={actions.viewLogs}
					/>
					<ActionRow
						icon={actions.isResolving ? spinner : <DraftingCompass size={16} />}
						label="View traces"
						testId="drilldown-view-traces"
						disabled={actions.isResolving}
						onClick={actions.viewTraces}
					/>
					{actions.breakout.queryData && (
						<ActionRow
							icon={<ChartBar size={16} />}
							label="Breakout by..."
							testId="drilldown-breakout"
							onClick={(): void => actions.setView(DrilldownView.Breakout)}
						/>
					)}
					{actions.links.map((link) => (
						<ActionRow
							key={link.id}
							icon={<Link size={16} />}
							label={link.label}
							testId="drilldown-context-link"
							onClick={(): void => actions.openLink(link)}
						/>
					))}
				</>
			)}
		</div>
	);
}
