import {
	type KeyboardEvent,
	type MouseEvent,
	type ReactNode,
	type RefObject,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from 'react';
import { createPortal } from 'react-dom';
import cx from 'classnames';

import styles from './SearchCombobox.module.scss';

export interface SearchComboboxOption {
	value: string;
	label: string;
	content: ReactNode;
}

interface SearchComboboxProps {
	inputRef: RefObject<HTMLInputElement | null>;
	testId: string;
	/** The chips before the input. */
	chips: ReactNode[];
	placeholder?: string;
	disabled: boolean;
	options: SearchComboboxOption[];
	noContent: ReactNode;
	searchValue: string;
	onSearch: (value: string) => void;
	onSelect: (value: string) => void;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Runs first. Stopping the propagation skips the built-in keys. */
	onInputKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
	onBlur: () => void;
	renderPopup: (list: ReactNode) => ReactNode;
	/** Renders the popup in the body, for a frame inside a clipped container. */
	portalled: boolean;
	className?: string;
}

interface PopupPlacement {
	above: boolean;
	left: number;
	top: number;
	width: number;
}

/**
 * A search field with chips, whose query stays in the field after a pick.
 * The `Combobox` of `@signozhq/ui` empties its query on every pick.
 */
function SearchCombobox({
	inputRef,
	testId,
	chips,
	placeholder,
	disabled,
	options,
	noContent,
	searchValue,
	onSearch,
	onSelect,
	open,
	onOpenChange,
	onInputKeyDown,
	onBlur,
	renderPopup,
	portalled,
	className,
}: SearchComboboxProps): JSX.Element {
	const listId = useId();
	const frameRef = useRef<HTMLDivElement>(null);
	const popupRef = useRef<HTMLDivElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const [placement, setPlacement] = useState<PopupPlacement>();
	const [active, setActive] = useState({ key: '', index: 0 });

	// A new query or list highlights its first option.
	const activeKey = `${options.length}|${searchValue}`;
	const activeIndex = active.key === activeKey ? active.index : 0;

	const isPopupOpen =
		open && !disabled && (options.length > 0 || Boolean(noContent));

	useLayoutEffect(() => {
		if (!isPopupOpen) {
			setPlacement(undefined);
			return undefined;
		}

		const updatePlacement = (): void => {
			if (!frameRef.current || !popupRef.current) {
				return;
			}
			const frame = frameRef.current.getBoundingClientRect();
			const { offsetHeight } = popupRef.current;
			const spaceBelow = window.innerHeight - frame.bottom;
			const above = spaceBelow < offsetHeight && frame.top > spaceBelow;
			const next = {
				above,
				left: frame.left,
				top: above ? frame.top - offsetHeight : frame.bottom,
				width: frame.width,
			};
			setPlacement((prev) =>
				prev?.above === next.above &&
				prev.left === next.left &&
				prev.top === next.top &&
				prev.width === next.width
					? prev
					: next,
			);
		};

		updatePlacement();
		window.addEventListener('resize', updatePlacement);
		window.addEventListener('scroll', updatePlacement, true);
		return (): void => {
			window.removeEventListener('resize', updatePlacement);
			window.removeEventListener('scroll', updatePlacement, true);
		};
	}, [isPopupOpen, options.length, chips.length]);

	useEffect(() => {
		listRef.current
			?.querySelector('[aria-selected="true"]')
			?.scrollIntoView?.({ block: 'nearest' });
	}, [activeIndex]);

	const moveActive = (step: number): void => {
		if (options.length > 0) {
			setActive({
				key: activeKey,
				index: (activeIndex + step + options.length) % options.length,
			});
		}
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
		if (event.nativeEvent.isComposing) {
			return;
		}

		onInputKeyDown(event);
		if (event.isPropagationStopped()) {
			return;
		}

		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (open) {
				moveActive(event.key === 'ArrowDown' ? 1 : -1);
			} else {
				onOpenChange(true);
			}
		} else if (event.key === 'Enter') {
			event.preventDefault();
			const option = options[activeIndex];
			if (!open) {
				onOpenChange(true);
			} else if (option) {
				onSelect(option.value);
			}
		} else if (event.key === 'Escape' && open) {
			// Keeps a surrounding dialog open.
			event.stopPropagation();
			onOpenChange(false);
		}
	};

	const handleFrameMouseDown = (event: MouseEvent<HTMLDivElement>): void => {
		if (disabled) {
			return;
		}
		if (event.target === inputRef.current) {
			onOpenChange(true);
		} else if (event.target === event.currentTarget) {
			event.preventDefault();
			inputRef.current?.focus();
			onOpenChange(true);
		}
	};

	const list =
		options.length > 0 ? (
			<div
				ref={listRef}
				id={listId}
				role="listbox"
				aria-label="Suggestions"
				className={styles.list}
				data-search-list
			>
				{options.map((option, index) => (
					<div
						key={option.value}
						id={`${listId}-${index}`}
						role="option"
						tabIndex={-1}
						title={option.label}
						aria-selected={index === activeIndex}
						className={styles.option}
						onMouseMove={(): void => {
							if (index !== activeIndex) {
								setActive({ key: activeKey, index });
							}
						}}
						onClick={(): void => onSelect(option.value)}
					>
						{option.content}
					</div>
				))}
			</div>
		) : (
			<div className={styles.empty}>{noContent}</div>
		);

	const popup = isPopupOpen && (
		<div
			ref={popupRef}
			className={cx(styles.popup, className, {
				[styles.above]: placement?.above && !portalled,
				[styles.portalled]: portalled,
			})}
			style={
				portalled
					? {
							left: placement?.left,
							top: placement?.top,
							width: placement?.width,
						}
					: undefined
			}
			data-testid={`${testId}-popup`}
			// The focus stays in the input, whose blur commits the query.
			onMouseDown={(event): void => event.preventDefault()}
		>
			{renderPopup(list)}
		</div>
	);

	return (
		<div className={styles.root}>
			<div
				ref={frameRef}
				className={cx(styles.frame, className, { [styles.disabled]: disabled })}
				data-testid={testId}
				onMouseDown={handleFrameMouseDown}
			>
				{chips}
				<input
					ref={inputRef}
					className={styles.input}
					type="text"
					role="combobox"
					autoComplete="off"
					aria-label={placeholder ?? 'Search'}
					aria-autocomplete="list"
					aria-haspopup="listbox"
					aria-expanded={isPopupOpen}
					aria-controls={isPopupOpen ? listId : undefined}
					aria-activedescendant={
						isPopupOpen && options.length > 0 ? `${listId}-${activeIndex}` : undefined
					}
					placeholder={chips.length === 0 ? placeholder : undefined}
					value={searchValue}
					disabled={disabled}
					onChange={(event): void => {
						onSearch(event.target.value);
						onOpenChange(true);
					}}
					onFocus={(): void => onOpenChange(true)}
					onBlur={(): void => {
						onOpenChange(false);
						onBlur();
					}}
					onKeyDown={handleKeyDown}
				/>
			</div>
			{portalled && popup ? createPortal(popup, document.body) : popup}
		</div>
	);
}

export default SearchCombobox;
