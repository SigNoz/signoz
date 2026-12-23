import { useEffect, useRef, useState } from 'react';
import { Popover } from '@signozhq/ui/popover';
import cx from 'classnames';
import { isBoolean } from 'lodash-es';

import './LineClampedText.styles.scss';

interface LineClampedTextTooltipProps {
	placement?: 'top' | 'bottom' | 'left' | 'right';
	overlayClassName?: string;
}

function LineClampedText({
	text,
	lines,
	tooltipProps,
}: {
	text: string | boolean;
	lines?: number;
	tooltipProps?: LineClampedTextTooltipProps;
}): JSX.Element {
	const [isOverflowing, setIsOverflowing] = useState(false);
	const textRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const checkOverflow = (): void => {
			if (textRef.current) {
				setIsOverflowing(
					textRef.current.scrollHeight > textRef.current.clientHeight,
				);
			}
		};

		checkOverflow();
		window.addEventListener('resize', checkOverflow);

		return (): void => {
			window.removeEventListener('resize', checkOverflow);
		};
	}, [text, lines]);

	const content = (
		<div
			ref={textRef}
			className="line-clamped-wrapper__text"
			style={{
				WebkitLineClamp: lines,
			}}
		>
			{isBoolean(text) ? String(text) : text}
		</div>
	);

	if (!isOverflowing) {
		return content;
	}

	return (
		<Popover
			trigger={content}
			nativeButton={false}
			openOnHover
			side={tooltipProps?.placement ?? 'top'}
			align="center"
			maxWidth={420}
		>
			<div
				className={cx('line-clamped-wrapper', tooltipProps?.overlayClassName)}
				onClick={(e): void => e.stopPropagation()}
			>
				{text}
			</div>
		</Popover>
	);
}

LineClampedText.defaultProps = {
	lines: 1,
	tooltipProps: {},
};

export default LineClampedText;
