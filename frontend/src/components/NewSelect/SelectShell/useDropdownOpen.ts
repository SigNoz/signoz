import { useCallback, useRef, useState } from 'react';

interface UseDropdownOpenReturn {
	isOpen: boolean;
	changeOpen: (open: boolean) => void;
}

/**
 * Open state that reports each change once. A press outside closes the dropdown
 * and also blurs the field, which asks to close it again before React renders.
 */
export function useDropdownOpen(
	onOpenChange: (open: boolean) => void,
): UseDropdownOpenReturn {
	const [isOpen, setIsOpen] = useState(false);
	const openRef = useRef(false);

	const changeOpen = useCallback(
		(open: boolean): void => {
			if (openRef.current === open) {
				return;
			}
			openRef.current = open;
			setIsOpen(open);
			onOpenChange(open);
		},
		[onOpenChange],
	);

	return { isOpen, changeOpen };
}
