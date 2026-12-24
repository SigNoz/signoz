import { type ReactNode, useCallback, useState } from 'react';
import { ArrowLeft } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';
import type { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import type { SeriesColorStyle } from 'lib/visualization/tooltip/types';
import { capitalize } from 'lodash-es';

import type { Action } from '../types';
import ActionDivider from './ActionDivider';
import ActionEntry from './ActionEntry';
import ActionRow from './ActionRow';
import BreakoutPicker from './BreakoutPicker';
import { findAction } from './findAction';

import styles from './ActionList.module.scss';

export interface ActionListHeader {
	/** The clicked item: a series, a slice, a row. */
	label: ReactNode;
	/** Tints the label and swatch: the clicked series' colour. */
	color?: string;
	/** What the clicked item is drawn from, named above the label. */
	signal?: TelemetrytypesSignalDTO;
}

interface ActionListProps {
	header: ActionListHeader;
	actions: Action[];
}

/**
 * The one list of a panel's actions, docked under a pinned tooltip or in a context
 * menu. An entry with children or a breakout picker opens as a stack with a back
 * row; everything else runs on click.
 */
export default function ActionList({
	header,
	actions,
}: ActionListProps): JSX.Element {
	// The id, not the action: picking another series rebuilds the actions, and an
	// open stack must run the new series' callbacks.
	const [openedId, setOpenedId] = useState<string | null>(null);
	const opened = openedId === null ? null : findAction(actions, openedId);
	const open = useCallback((action: Action): void => setOpenedId(action.id), []);
	const back = useCallback((): void => setOpenedId(null), []);

	if (opened) {
		return (
			<div
				key={opened.id}
				className={styles.stage}
				data-testid="chart-tooltip-action-list"
			>
				<ActionRow
					label={opened.breakout ? 'Breakout by' : opened.label}
					icon={<ArrowLeft size={16} />}
					onClick={back}
					testId={`drilldown-${opened.id}-back`}
				/>
				<ActionDivider />
				{opened.breakout ? (
					<BreakoutPicker
						queryData={opened.breakout.queryData}
						onPick={opened.breakout.onPick}
					/>
				) : (
					<div className={styles.list}>
						{opened.children?.map((action) => (
							<ActionEntry key={action.id} action={action} onOpen={open} />
						))}
					</div>
				)}
			</div>
		);
	}

	const colorStyle: SeriesColorStyle = { '--series-color': header.color };

	return (
		<div
			key="main"
			className={styles.stage}
			style={colorStyle}
			data-testid="chart-tooltip-action-list"
		>
			<div className={styles.heading}>
				{header.signal && (
					<Typography
						variant="label"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						display="block"
						textOverflow="ellipsis"
						testId="chart-tooltip-action-signal"
					>
						{capitalize(header.signal)}
					</Typography>
				)}
				<div className={styles.headingRow}>
					{header.color && <span className={styles.swatch} aria-hidden="true" />}
					<span className={styles.headingLabel}>
						<Typography
							variant="label"
							size="base"
							weight="medium"
							color="inherit"
							as="span"
							display="block"
							textOverflow="ellipsis"
							testId="chart-tooltip-action-label"
						>
							{header.label}
						</Typography>
					</span>
				</div>
			</div>
			<ActionDivider />
			<div className={styles.list}>
				{actions.map((action) => (
					<ActionEntry key={action.id} action={action} onOpen={open} />
				))}
			</div>
		</div>
	);
}
