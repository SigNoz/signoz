import {
	type Key,
	type ReactNode,
	type SyntheticEvent,
	useCallback,
	useRef,
	useState,
} from 'react';
import { Search } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import cx from 'classnames';

import type { ColumnFilterDropdownProps } from './types';

import styles from './ResizeTable.module.scss';

const NO_KEYS: Key[] = [];

const stopPropagation = (event: SyntheticEvent): void => {
	event.stopPropagation();
};

interface ColumnFilterProps {
	label: string;
	testId: string;
	appliedKeys?: Key[];
	onApply: (keys: Key[]) => void;
	onOpenChange?: (open: boolean) => void;
	renderDropdown: (props: ColumnFilterDropdownProps) => ReactNode;
}

function ColumnFilter({
	label,
	testId,
	appliedKeys = NO_KEYS,
	onApply,
	onOpenChange,
	renderDropdown,
}: ColumnFilterProps): JSX.Element {
	const handle = usePopoverHandle();
	const [isOpen, setIsOpen] = useState(false);
	const [selectedKeys, setSelectedKeysState] = useState(appliedKeys);
	// A dropdown may select and confirm in the same event.
	const selectedKeysRef = useRef(selectedKeys);

	const setSelectedKeys = useCallback((keys: Key[]): void => {
		selectedKeysRef.current = keys;
		setSelectedKeysState(keys);
	}, []);

	const handleOpenChange = (open: boolean): void => {
		if (open) {
			setSelectedKeys(appliedKeys);
		}
		setIsOpen(open);
		onOpenChange?.(open);
	};

	const close = (): void => {
		handle.close();
	};

	return (
		// Events from the portalled popover bubble through React to the header cell.
		<span
			onMouseDown={stopPropagation}
			onClick={stopPropagation}
			onKeyDown={stopPropagation}
		>
			<Popover
				handle={handle}
				nativeButton
				side="bottom"
				align="end"
				aria-label={`Filter ${label}`}
				testId={testId}
				onOpenChange={handleOpenChange}
				trigger={
					<Button
						type="button"
						variant="ghost"
						color="secondary"
						size="sm"
						icon
						aria-label={`Filter ${label}`}
					>
						<Search
							size={14}
							className={cx(appliedKeys.length > 0 && styles.activeFilter)}
						/>
					</Button>
				}
			>
				{renderDropdown({
					selectedKeys,
					setSelectedKeys,
					visible: isOpen,
					close,
					confirm: ({ closeDropdown } = { closeDropdown: true }): void => {
						onApply(selectedKeysRef.current);
						if (closeDropdown) {
							close();
						}
					},
					clearFilters: ({ confirm = false, closeDropdown = false } = {}): void => {
						setSelectedKeys(NO_KEYS);
						if (confirm) {
							onApply(NO_KEYS);
						}
						if (closeDropdown) {
							close();
						}
					},
				})}
			</Popover>
		</span>
	);
}

export default ColumnFilter;
