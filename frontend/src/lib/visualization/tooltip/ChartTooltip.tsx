import {
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
	useMemo,
	useState,
} from 'react';
import cx from 'classnames';
import { Typography } from '@signozhq/ui/typography';

import { UNPIN_HINT } from './hints';
import { rowCount } from './model';
import type { TooltipModel, TooltipRow } from './types';
import TooltipFooter from './TooltipFooter';
import TooltipRowList from './TooltipRowList';
import TooltipRowView from './TooltipRowView';
import TooltipSearch from './TooltipSearch';

import Caption from './Caption';
import { matchesQuery } from './matchesQuery';
import StripText from './StripText';

import Styles from './ChartTooltip.module.scss';

/** From this many rows a pinned tooltip offers a search. */
const SEARCHABLE_ROWS = 5;

export interface ChartTooltipProps<D = never> {
	model: TooltipModel<D>;
	isPinned: boolean;
	canPin?: boolean;
	/** Makes every row a button. */
	onRowClick?: (row: TooltipRow<D>, event: ReactMouseEvent) => void;
	/** The search field's placeholder, naming what the rows are. */
	searchPlaceholder?: string;
	/** A second panel under the tooltip: a pinned tooltip's actions. */
	actions?: ReactNode;
	/** The root's test id; the parts' ids are fixed. */
	testId?: string;
	className?: string;
}

/** The one tooltip surface: draws whatever model a chart builds. */
export default function ChartTooltip<D = never>({
	model,
	isPinned,
	canPin = false,
	onRowClick,
	searchPlaceholder = 'Search time series...',
	actions,
	testId = 'uplot-tooltip-container',
	className,
}: ChartTooltipProps<D>): JSX.Element {
	const { header, summary, active, footer } = model;
	const [query, setQuery] = useState('');
	const totalRows = rowCount(model);
	const showSearch = isPinned && totalRows >= SEARCHABLE_ROWS;
	// The hovered row floats to the top, so it leaves the list it came from.
	const sections = useMemo(
		() =>
			model.sections
				.map((section) => ({
					...section,
					rows: section.rows.filter(
						(row) =>
							row.id !== active?.id && (!showSearch || matchesQuery(row, query)),
					),
				}))
				.filter((section) => section.rows.length > 0),
		[model.sections, active, showSearch, query],
	);
	const showActive =
		active != null && (!showSearch || matchesQuery(active, query));
	const hasRows = sections.length > 0;
	const hasStrip = header != null;

	return (
		<div
			className={cx(Styles.root, className)}
			data-chart-tooltip
			data-pinned={isPinned}
			data-testid={testId}
		>
			<div className={cx(Styles.surface, Styles.container)}>
				{hasStrip && (
					<div className={Styles.strip}>
						{header.color && (
							<span
								className={Styles.swatch}
								style={{ backgroundColor: header.color }}
							/>
						)}
						<span className={Styles.stripTitle} title={header.title}>
							<StripText testId="chart-tooltip-title">{header.title}</StripText>
						</span>
						{header.partial && (
							<StripText testId="chart-tooltip-partial">(partial)</StripText>
						)}
					</div>
				)}
				{header?.subtitle && (
					<div className={Styles.subtitle}>
						<Typography
							variant="code"
							size="small"
							weight="regular"
							color="secondary"
							as="span"
							display="block"
							textOverflow="wrap"
							testId="chart-tooltip-subtitle"
						>
							{header.subtitle}
						</Typography>
					</div>
				)}
				{header?.filter && (
					<div
						className={Styles.filter}
						style={{ color: header.filter.color }}
						data-testid="chart-tooltip-filter"
					>
						<span className={Styles.swatch} />
						<Typography
							variant="label"
							size="base"
							weight="medium"
							color="inherit"
							as="span"
							display="block"
							textOverflow="ellipsis"
						>
							{header.filter.label}
						</Typography>
					</div>
				)}
				{summary && (
					<div className={Styles.summary}>
						<Typography
							variant="label"
							size="base"
							weight="bold"
							color="main"
							as="span"
							textOverflow="visible"
							tabularNumbers
							testId="chart-tooltip-summary-label"
						>
							{summary.label}
						</Typography>
						<Typography
							variant="label"
							size="base"
							weight="bold"
							color="main"
							as="span"
							textOverflow="visible"
							tabularNumbers
							testId="chart-tooltip-summary-value"
						>
							{summary.value}
						</Typography>
					</div>
				)}

				{showSearch && (
					<TooltipSearch
						value={query}
						onChange={setQuery}
						placeholder={searchPlaceholder}
					/>
				)}

				<div
					className={cx(Styles.body, {
						[Styles.hasActive]:
							showActive ||
							sections.some((section) => section.rows.some((row) => row.active)),
					})}
				>
					{showActive && (
						<div className={Styles.active} data-testid="chart-tooltip-active">
							<TooltipRowView row={{ ...active, active: true }} />
						</div>
					)}
					{sections.map((section) => (
						<div key={section.id} className={Styles.section}>
							{section.title && (
								<div className={Styles.caption}>
									<Caption testId="chart-tooltip-section">{section.title}</Caption>
								</div>
							)}
							{section.columns && (
								<div className={Styles.columns} data-testid="chart-tooltip-columns">
									<Caption>{section.columns[0]}</Caption>
									<Caption>{section.columns[1]}</Caption>
								</div>
							)}
							<TooltipRowList rows={section.rows} onRowClick={onRowClick} />
						</div>
					))}
					{showSearch && !hasRows && !showActive && (
						<Typography
							variant="label"
							size="base"
							weight="regular"
							color="secondary"
							as="div"
							textOverflow="wrap"
							paddingX={6}
							paddingY={5}
							testId="chart-tooltip-empty"
						>
							No matches
						</Typography>
					)}
				</div>

				{!(isPinned && actions) && (
					<TooltipFooter
						hint={isPinned ? UNPIN_HINT : footer?.hint}
						canPin={canPin}
					/>
				)}
			</div>
			{actions && (
				<div className={Styles.actions} data-testid="chart-tooltip-actions">
					<div className={Styles.actionsInner}>
						<div className={Styles.surface}>{actions}</div>
					</div>
				</div>
			)}
		</div>
	);
}
