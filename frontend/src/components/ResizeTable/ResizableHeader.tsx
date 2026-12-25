import { SyntheticEvent, useMemo } from 'react';
import { Resizable, ResizeCallbackData } from 'react-resizable';
import cx from 'classnames';

import { enableUserSelectHack } from './config';
import styles from './ResizableHeader.module.scss';

import './ResizeTable.styles.scss';

function ResizableHeader(props: ResizableHeaderProps): JSX.Element {
	const { onResize, width, ...restProps } = props;

	const handle = useMemo(
		() => (
			<span
				onClick={(e): void => e.stopPropagation()}
				className={cx('resize-handle', styles.handle)}
			/>
		),
		[],
	);

	if (!width) {
		return <th {...restProps} className="resizable-header" />;
	}

	return (
		<Resizable
			width={width}
			height={0}
			handle={handle}
			onResize={onResize}
			draggableOpts={enableUserSelectHack}
			minConstraints={[150, 0]}
		>
			<th {...restProps} className="resizable-header" />
		</Resizable>
	);
}

interface ResizableHeaderProps {
	onResize: (e: SyntheticEvent<Element>, data: ResizeCallbackData) => void;
	width: number;
}

export default ResizableHeader;
