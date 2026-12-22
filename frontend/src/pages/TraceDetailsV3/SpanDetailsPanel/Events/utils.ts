// autoFocus would scroll the panel to the search box.
export function focusWithoutScroll(input: HTMLInputElement | null): void {
	input?.focus({ preventScroll: true });
}
