import {
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
	useMemo,
	useState,
} from 'react';
import cx from 'classnames';
import { Pin } from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Typography } from '@signozhq/ui/typography';

import { type TooltipModel, type TooltipRow, rowCount } from './model';
import TooltipFooter from './TooltipFooter';
import TooltipRowList from './TooltipRowList';
import TooltipRowView from './TooltipRowView';
import TooltipSearch from './TooltipSearch';

import Styles from './ChartTooltip.module.scss';

/** Past this many rows a pinned tooltip offers a filter. */
const SEARCHABLE_ROWS = 10;

export interface ChartTooltipProps {
	model: TooltipModel;
	isPinned: boolean;
	canPin?: boolean;
	pinKey?: string;
	onDismiss: () => void;
	/** Makes every row a button. */
	onRowClick?: (row: TooltipRow, event: ReactMouseEvent) => void;
	/** A filter over the rows. Defaults to a pinned tooltip with many rows. */
	searchable?: boolean;
	/** Rendered between the rows and the footer: a pinned tooltip's actions. */
	actions?: ReactNode;
	/** The root's test id; the parts' ids are fixed. */
	testId?: string;
	className?: string;
}

const PinnedBadge = (): JSX.Element => (
	<Badge
		variant="outlined"
		color="primary"
		prefix={<Pin size={10} />}
		testId="chart-tooltip-status"
	>
		Pinned
	</Badge>
);

const Caption = ({
	children,
	testId,
}: {
	children: ReactNode;
	testId?: string;
}): JSX.Element => (
	<Typography
		variant="uppercase"
		size="small"
		weight="regular"
		color="secondary"
		as="span"
		display="block"
		textOverflow="ellipsis"
		testId={testId}
	>
		{children}
	</Typography>
);

const SummaryText = ({
	children,
	testId,
}: {
	children: ReactNode;
	testId: string;
}): JSX.Element => (
	<Typography
		variant="code"
		size="small"
		weight="bold"
		color="main"
		as="span"
		textOverflow="visible"
		tabularNumbers
		testId={testId}
	>
		{children}
	</Typography>
);

function matchesQuery(row: TooltipRow, query: string): boolean {
	const needle = query.trim().toLowerCase();
	return needle === '' || row.label.toLowerCase().includes(needle);
}

/** The one tooltip surface: draws whatever model a chart builds. */
export default function ChartTooltip({
	model,
	isPinned,
	canPin = false,
	pinKey,
	onDismiss,
	onRowClick,
	searchable,
	actions,
	testId = 'uplot-tooltip-container',
	className,
}: ChartTooltipProps): JSX.Element {
	const { header, summary, active, footer } = model;
	const [query, setQuery] = useState('');
	const totalRows = rowCount(model);
	const showSearch = searchable ?? (isPinned && totalRows > SEARCHABLE_ROWS);
	const sections = useMemo(
		() =>
			showSearch && query
				? model.sections.map((section) => ({
						...section,
						rows: section.rows.filter((row) => matchesQuery(row, query)),
					}))
				: model.sections,
		[model.sections, showSearch, query],
	);
	const hasRows = sections.some((section) => section.rows.length > 0);
	const showIdentity = header != null || summary != null;

	return (
		<div
			className={cx(Styles.container, className, { [Styles.pinned]: isPinned })}
			data-pinned={isPinned}
			data-testid={testId}
		>
			{showIdentity && (
				<div className={Styles.identity}>
					{header && (
						<div className={Styles.header}>
							{header.color && (
								<span
									className={Styles.marker}
									style={{ backgroundColor: header.color, borderColor: header.color }}
								/>
							)}
							<span className={Styles.title} title={header.title}>
								<Typography
									variant="label"
									size="base"
									weight="medium"
									color="main"
									as="span"
									display="block"
									textOverflow="ellipsis"
									tabularNumbers
									testId="chart-tooltip-title"
								>
									{header.title}
								</Typography>
							</span>
							{(header.partial || isPinned) && (
								<span className={Styles.headerEnd}>
									{header.partial && (
										<Typography
											variant="label"
											size="small"
											weight="regular"
											color="secondary"
											as="span"
											textOverflow="visible"
											testId="chart-tooltip-partial"
										>
											(partial)
										</Typography>
									)}
									{isPinned && <PinnedBadge />}
								</span>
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
							<span className={Styles.filterMarker} />
							<Typography
								variant="code"
								size="small"
								weight="regular"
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
							<SummaryText testId="chart-tooltip-summary-label">
								{summary.label}
							</SummaryText>
							<span className={Styles.summarySeparator} />
							<SummaryText testId="chart-tooltip-summary-value">
								{summary.value}
							</SummaryText>
							{!header && isPinned && <PinnedBadge />}
						</div>
					)}
				</div>
			)}

			{active && (
				<div className={Styles.active} data-testid="chart-tooltip-active">
					<TooltipRowView row={{ ...active, active: true }} />
				</div>
			)}

			{(showIdentity || active) && (hasRows || showSearch) && (
				<span className={Styles.divider} />
			)}

			{showSearch && <TooltipSearch value={query} onChange={setQuery} />}

			{sections.map(
				(section) =>
					section.rows.length > 0 && (
						<div key={section.id} className={Styles.section}>
							{section.title && (
								<div className={Styles.sectionTitle}>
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
					),
			)}

			{showSearch && !hasRows && (
				<Typography
					variant="paragraph"
					size="small"
					weight="regular"
					color="secondary"
					as="div"
					textOverflow="wrap"
					paddingX={4}
					paddingY={3}
					testId="chart-tooltip-empty"
				>
					No series match
				</Typography>
			)}

			{actions && (
				<div className={Styles.actions} data-testid="chart-tooltip-actions">
					{actions}
				</div>
			)}

			<TooltipFooter
				hint={footer?.hint}
				canPin={canPin}
				pinKey={pinKey}
				isPinned={isPinned}
				onUnpin={onDismiss}
			/>
		</div>
	);
}
