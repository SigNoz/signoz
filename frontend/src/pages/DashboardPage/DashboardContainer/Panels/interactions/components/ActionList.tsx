import { type CSSProperties, type ReactNode, useState } from 'react';
import { ArrowLeft } from '@signozhq/icons';
import { Divider } from '@signozhq/ui/divider';
import { Typography } from '@signozhq/ui/typography';

import type { Action } from '../types';
import ActionRow from './ActionRow';
import BreakoutPicker from './BreakoutPicker';

import styles from './ActionList.module.scss';

export interface ActionListHeader {
	/** The clicked item: a series, a slice, a row. */
	label: ReactNode;
	/** Tints the label and swatch: the clicked series' colour. */
	color?: string;
}

interface ActionListProps {
	header: ActionListHeader;
	actions: Action[];
}

function Rule(): JSX.Element {
	return (
		<div className={styles.divider}>
			<Divider />
		</div>
	);
}

function Row({
	action,
	onOpen,
}: {
	action: Action;
	onOpen: (action: Action) => void;
}): JSX.Element {
	const opensStack = !!(action.children || action.breakout);
	return (
		<ActionRow
			label={action.label}
			icon={action.icon}
			opensStack={opensStack}
			loading={action.state === 'loading'}
			disabled={action.state === 'disabled'}
			disabledReason={action.disabledReason}
			onClick={(): void => (opensStack ? onOpen(action) : action.run?.())}
			testId={action.testId}
		/>
	);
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
	const [opened, setOpened] = useState<Action | null>(null);
	const back = (): void => setOpened(null);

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
				<Rule />
				{opened.breakout ? (
					<BreakoutPicker
						queryData={opened.breakout.queryData}
						onPick={opened.breakout.onPick}
					/>
				) : (
					<div className={styles.list}>
						{opened.children?.map((action) => (
							<Row key={action.id} action={action} onOpen={setOpened} />
						))}
					</div>
				)}
			</div>
		);
	}

	return (
		<div
			key="main"
			className={styles.stage}
			style={{ '--series-color': header.color } as CSSProperties}
			data-testid="chart-tooltip-action-list"
		>
			<div className={styles.heading}>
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
			<Rule />
			{actions.map((action) => (
				<Row key={action.id} action={action} onOpen={setOpened} />
			))}
		</div>
	);
}
