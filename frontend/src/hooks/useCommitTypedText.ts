import { FocusEvent, FormEvent, KeyboardEvent, useRef } from 'react';

interface UseCommitTypedTextProps {
	commit: (text: string) => void;
	/** Matches one separator: typing or pasting it commits at once. */
	separators?: RegExp;
}

interface UseCommitTypedTextReturn {
	/** Call when the combobox reports a pick, which consumes the typed text. */
	discard: () => void;
	onBlur: () => void;
	/** For an element around the combobox: events of its popup bubble to it. */
	wrapperProps: {
		onInput: (event: FormEvent<HTMLElement>) => void;
		onFocus: (event: FocusEvent<HTMLElement>) => void;
		onKeyDownCapture: (event: KeyboardEvent<HTMLElement>) => void;
	};
}

/**
 * The combobox owns its query and has no prop to set it, so the input is
 * emptied the way typing would.
 */
function clearInput(input: HTMLInputElement): void {
	Reflect.set(HTMLInputElement.prototype, 'value', '', input);
	input.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Keeps what was typed into a `Combobox` when the user leaves without picking. */
export function useCommitTypedText({
	commit,
	separators,
}: UseCommitTypedTextProps): UseCommitTypedTextReturn {
	// The combobox empties its search as it closes, before the blur, so the text
	// is read off the input events instead.
	const typed = useRef('');
	// After a split the first row stays highlighted, and Enter would untick it.
	const justSplit = useRef(false);

	return {
		discard: (): void => {
			typed.current = '';
		},
		onBlur: (): void => {
			const text = typed.current.trim();
			typed.current = '';
			if (text) {
				commit(text);
			}
		},
		wrapperProps: {
			onInput: ({ target }): void => {
				if (!(target instanceof HTMLInputElement)) {
					return;
				}
				typed.current = target.value;
				if (target.value) {
					justSplit.current = false;
				}
				if (separators && target.value.search(separators) !== -1) {
					typed.current = '';
					justSplit.current = true;
					commit(target.value);
					clearInput(target);
				}
			},
			// A reopened popup starts empty.
			onFocus: ({ target }): void => {
				if (target instanceof HTMLInputElement && !target.value) {
					typed.current = '';
				}
			},
			onKeyDownCapture: (event): void => {
				if (event.key === 'Escape') {
					typed.current = '';
				}
				if (event.key === 'Enter' && justSplit.current) {
					event.preventDefault();
					event.stopPropagation();
				}
				justSplit.current = false;
			},
		},
	};
}
