import type { ChangeEvent, KeyboardEvent } from 'react';
import {
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { Input } from '@signozhq/ui/input';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import cx from 'classnames';
import { useDashboardVariableNames } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardVariableNames';

import { DASHBOARD_NAME_MAX_LENGTH } from '../../../constants';
import { findVariableToken, insertVariable } from './variableToken';

import styles from './PanelTitleInput.module.scss';

interface PanelTitleInputProps {
	value: string;
	onChange: (value: string) => void;
}

interface VariableOption {
	/** Whole title after insertion. */
	value: string;
	label: string;
	cursor: number;
}

function PanelTitleInput({
	value,
	onChange,
}: PanelTitleInputProps): JSX.Element {
	const variableNames = useDashboardVariableNames();
	const inputRef = useRef<HTMLInputElement>(null);
	const pendingCursor = useRef<number | null>(null);
	const [cursor, setCursor] = useState(0);
	const [focused, setFocused] = useState(false);
	const [dismissed, setDismissed] = useState(false);
	const [activeIndex, setActiveIndex] = useState(0);
	const anchorRef = useRef<HTMLDivElement>(null);
	const listId = useId();
	const suggestions = usePopoverHandle();

	const options = useMemo<VariableOption[]>(() => {
		const token = findVariableToken(value, cursor);
		if (!token) {
			return [];
		}
		const query = token.query.toLowerCase();
		return variableNames
			.filter((name) => name.toLowerCase().startsWith(query))
			.map((name) => {
				const next = insertVariable(value, token, name);
				return { value: next.text, label: name, cursor: next.cursor };
			});
	}, [value, cursor, variableNames]);

	useLayoutEffect(() => {
		if (pendingCursor.current === null) {
			return;
		}
		inputRef.current?.setSelectionRange(
			pendingCursor.current,
			pendingCursor.current,
		);
		setCursor(pendingCursor.current);
		pendingCursor.current = null;
	}, [value]);

	const syncCursor = (): void => {
		setCursor(inputRef.current?.selectionStart ?? 0);
	};

	const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
		setDismissed(false);
		setActiveIndex(0);
		syncCursor();
		onChange(event.target.value);
	};

	const pick = (option: VariableOption): void => {
		pendingCursor.current = option.cursor;
		setDismissed(true);
		onChange(option.value);
	};

	const isOpen = focused && !dismissed && options.length > 0;
	const active = Math.min(activeIndex, options.length - 1);

	useEffect(() => {
		if (isOpen && anchorRef.current) {
			suggestions.showAt(anchorRef.current);
		} else {
			suggestions.close();
		}
	}, [isOpen, suggestions]);

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
		if (!isOpen) {
			return;
		}
		switch (event.key) {
			case 'Escape':
				setDismissed(true);
				break;
			case 'Enter':
				event.preventDefault();
				pick(options[active]);
				break;
			case 'ArrowDown':
				event.preventDefault();
				setActiveIndex((active + 1) % options.length);
				break;
			case 'ArrowUp':
				event.preventDefault();
				setActiveIndex((active - 1 + options.length) % options.length);
				break;
			default:
		}
	};

	return (
		<div className={styles.container} ref={anchorRef}>
			<Input
				ref={inputRef}
				testId="panel-editor-v2-title"
				placeholder="Panel title"
				value={value}
				maxLength={DASHBOARD_NAME_MAX_LENGTH}
				autoComplete="off"
				aria-autocomplete="list"
				aria-controls={isOpen ? listId : undefined}
				aria-activedescendant={isOpen ? `${listId}-${active}` : undefined}
				onChange={handleChange}
				onKeyDown={handleKeyDown}
				onKeyUp={syncCursor}
				onClick={syncCursor}
				onFocus={(): void => {
					setFocused(true);
					setDismissed(false);
				}}
				onBlur={(): void => setFocused(false)}
			/>
			<Popover
				side="bottom"
				align="start"
				handle={suggestions}
				// The caret stays in the title while the suggestions are open.
				initialFocus={false}
				finalFocus={false}
				width="var(--anchor-width)"
				maxWidth="var(--anchor-width)"
				maxHeight={300}
				aria-label="Insert a variable"
			>
				<div id={listId} role="listbox" className={styles.suggestions}>
					{options.map((option, index) => (
						<button
							key={option.label}
							id={`${listId}-${index}`}
							type="button"
							role="option"
							tabIndex={-1}
							aria-selected={index === active}
							className={cx(styles.suggestion, {
								[styles.active]: index === active,
							})}
							onMouseDown={(e): void => e.preventDefault()}
							onMouseEnter={(): void => setActiveIndex(index)}
							onClick={(): void => pick(option)}
						>
							{option.label}
						</button>
					))}
				</div>
			</Popover>
		</div>
	);
}

export default PanelTitleInput;
