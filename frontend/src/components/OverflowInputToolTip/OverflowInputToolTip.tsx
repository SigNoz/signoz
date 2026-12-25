import { ChangeEventHandler, useEffect, useRef, useState } from 'react';
import { Input } from '@signozhq/ui/input';
import { Tooltip } from '@signozhq/ui/tooltip';
import cx from 'classnames';

import './OverflowInputToolTip.scss';

export interface OverflowTooltipInputProps {
	value?: string;
	defaultValue?: string;
	onChange?: ChangeEventHandler<HTMLInputElement>;
	disabled?: boolean;
	autoFocus?: boolean;
	placeholder?: string;
	className?: string;
	tooltipPlacement?: 'top' | 'bottom' | 'left' | 'right';
	minAutoWidth?: number;
	maxAutoWidth?: number;
}

function OverflowInputToolTip({
	value,
	defaultValue,
	onChange,
	disabled = false,
	autoFocus,
	placeholder,
	tooltipPlacement = 'top',
	className,
	minAutoWidth = 70,
	maxAutoWidth = 150,
}: OverflowTooltipInputProps): JSX.Element {
	const inputRef = useRef<HTMLInputElement>(null);
	const mirrorRef = useRef<HTMLSpanElement | null>(null);
	const [width, setWidth] = useState<number>(minAutoWidth);
	const [isOverflowing, setIsOverflowing] = useState<boolean>(false);

	useEffect(() => {
		const input = inputRef.current;
		const mirror = mirrorRef.current;
		if (!input || !mirror) {
			setIsOverflowing(false);
			return;
		}

		mirror.textContent = String(value ?? '') || ' ';
		const mirrorWidth = mirror.offsetWidth + 24;
		setWidth(Math.min(maxAutoWidth, Math.max(minAutoWidth, mirrorWidth)));

		// consider clamped when mirrorWidth reaches maxAutoWidth (allow -5px tolerance)
		const isClamped = mirrorWidth >= maxAutoWidth - 5;
		const overflow = input.scrollWidth > input.clientWidth && isClamped;

		setIsOverflowing(overflow);
	}, [value, disabled, minAutoWidth, maxAutoWidth, width]);

	const tooltipTitle = !disabled && isOverflowing ? String(value ?? '') : '';

	return (
		<>
			<span
				ref={mirrorRef}
				aria-hidden
				className="overflow-input-mirror"
				data-testid="overflow-input-mirror"
			/>
			<Tooltip title={tooltipTitle} side={tooltipPlacement}>
				<span className={cx('overflow-input', className)}>
					<Input
						ref={inputRef}
						value={value}
						defaultValue={defaultValue}
						onChange={onChange}
						disabled={disabled}
						disabledTooltip={undefined}
						// oxlint-disable-next-line jsx_a11y/no-autofocus
						autoFocus={autoFocus}
						placeholder={placeholder}
						width={width}
						testId="overflow-input"
					/>
				</span>
			</Tooltip>
		</>
	);
}

OverflowInputToolTip.displayName = 'OverflowInputToolTip';

export default OverflowInputToolTip;
