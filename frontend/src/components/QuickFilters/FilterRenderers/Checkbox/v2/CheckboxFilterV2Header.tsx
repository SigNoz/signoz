import type { KeyboardEvent } from 'react';
import { memo, useCallback } from 'react';
import { Typography } from '@signozhq/ui/typography';
import { ChevronDown, ChevronRight, Undo2 } from '@signozhq/icons';
import cx from 'classnames';

import { SectionActionButton } from '../../shared/SectionActionButton/SectionActionButton';

import styles from './CheckboxFilterV2Header.module.scss';

interface CheckboxFilterHeaderProps {
	title: string;
	isOpen: boolean;
	canReset: boolean;
	onToggleOpen: () => void;
	onClear: () => void;
	/** Without it the header is a plain title: no chevron and no toggle. */
	collapsible?: boolean;
}

function CheckboxFilterV2HeaderBase({
	title,
	isOpen,
	canReset,
	onToggleOpen,
	onClear,
	collapsible = true,
}: CheckboxFilterHeaderProps): JSX.Element {
	const handleKeyDown = useCallback(
		(e: KeyboardEvent<HTMLElement>): void => {
			if (e.key === 'Enter' || e.key === ' ') {
				onToggleOpen();
			}
		},
		[onToggleOpen],
	);

	return (
		<section
			role={collapsible ? 'button' : undefined}
			tabIndex={collapsible ? 0 : undefined}
			className={cx(styles.header, !collapsible && styles.static)}
			onClick={collapsible ? onToggleOpen : undefined}
			onKeyDown={collapsible ? handleKeyDown : undefined}
			data-testid="checkbox-filter-header"
			data-state={isOpen ? 'open' : 'closed'}
		>
			<section className={styles.leftAction}>
				{collapsible &&
					(isOpen ? (
						<ChevronDown size={13} cursor="pointer" />
					) : (
						<ChevronRight size={13} cursor="pointer" />
					))}
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="secondary"
					as="span"
					display="inline-block"
					minWidth={0}
					textOverflow="ellipsis"
					textTransform="capitalize"
				>
					{title}
				</Typography>
			</section>
			{isOpen && canReset && (
				<section className={styles.rightAction}>
					<SectionActionButton
						icon={<Undo2 size={14} />}
						tooltip="Reset"
						onClick={onClear}
						testId="checkbox-filter-clear-all"
					/>
				</section>
			)}
		</section>
	);
}

export const CheckboxFilterV2Header = memo(CheckboxFilterV2HeaderBase);
