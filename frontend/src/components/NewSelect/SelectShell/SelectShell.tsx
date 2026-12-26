import {
	type KeyboardEvent,
	type MouseEvent,
	useLayoutEffect,
	useRef,
	useState,
} from 'react';
import { ChevronDown, X } from '@signozhq/icons';
import { Spinner } from '@signozhq/ui/spinner';
import cx from 'classnames';

import SelectPopup from './SelectPopup';
import type { SelectShellProps } from './types';
import { useSelectShellEvents } from './useSelectShellEvents';

import styles from './SelectShell.module.scss';

const stopMouse = (event: MouseEvent): void => {
	event.preventDefault();
	event.stopPropagation();
};

const stopKey = (event: KeyboardEvent): void => event.stopPropagation();

/**
 * The control and popup every local select shares: a search field that shows the
 * selection, and a popup the caller fills. It holds no selection of its own.
 */
function SelectShell({
	rootRef,
	inputRef,
	id,
	testId,
	className,
	multiple = false,
	singleLine = false,
	borderless = false,
	disabled = false,
	loading = false,
	placeholder,
	open,
	onOpenChange,
	search,
	clear,
	popup,
	onKeyDown,
	children,
	...ariaProps
}: SelectShellProps): JSX.Element {
	const popupRef = useRef<HTMLDivElement>(null);
	// Set on the first open; the popup then stays mounted, hidden while closed.
	const [mount, setMount] = useState<{ container: HTMLElement | null }>();
	const { getContainer } = popup;

	useLayoutEffect(() => {
		if (!open || !rootRef.current) {
			return;
		}
		// A dialog clips its content, so the popup leaves it.
		const container =
			getContainer?.(rootRef.current) ??
			(rootRef.current.closest('[role="dialog"]') ? document.body : null);
		setMount((previous) =>
			previous?.container === container ? previous : { container },
		);
	}, [open, getContainer, rootRef]);

	const events = useSelectShellEvents({
		rootRef,
		inputRef,
		popupRef,
		open,
		onOpenChange,
		disabled,
		onKeyDown,
	});

	const hasPlaceholder = !children && search.text === '';

	return (
		<div
			ref={rootRef}
			className={cx(
				styles.root,
				{
					[styles.isMultiple]: multiple,
					[styles.isSingleLine]: singleLine,
					[styles.isBorderless]: borderless,
					[styles.isDisabled]: disabled,
					[styles.isOpen]: open,
				},
				className,
			)}
			data-testid={testId}
			onMouseDown={events.onMouseDown}
			onBlur={events.onBlur}
			onKeyDown={events.onKeyDown}
		>
			<div className={styles.control}>
				{children}
				{hasPlaceholder && (
					<span className={styles.placeholder}>{placeholder}</span>
				)}
				<input
					{...ariaProps}
					ref={inputRef}
					id={id}
					className={styles.input}
					type="text"
					role="combobox"
					autoComplete="off"
					aria-autocomplete="list"
					aria-haspopup="listbox"
					aria-expanded={open}
					aria-controls={mount ? popup.listId : undefined}
					aria-activedescendant={open ? popup.activeOptionId : undefined}
					disabled={disabled}
					size={multiple ? search.text.length + 1 : undefined}
					value={search.text}
					onChange={(event): void => search.onChange(event.target.value)}
				/>
				{clear && !disabled ? (
					<button
						type="button"
						className={styles.clear}
						aria-label="Clear"
						data-testid={clear.testId}
						tabIndex={-1}
						onMouseDown={stopMouse}
						onKeyDown={stopKey}
						onClick={(): void => {
							clear.onClear();
							inputRef.current?.focus();
						}}
					>
						<X size={14} />
					</button>
				) : (
					<span className={styles.suffix}>
						{loading ? <Spinner size={14} /> : <ChevronDown size={16} />}
					</span>
				)}
			</div>
			{mount && (
				<SelectPopup
					open={open}
					container={mount.container}
					triggerRef={rootRef}
					popupRef={popupRef}
					placement={popup.placement}
					className={popup.className}
					onMouseDown={events.onPopupMouseDown}
				>
					{popup.content}
				</SelectPopup>
			)}
		</div>
	);
}

export default SelectShell;
