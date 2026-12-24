import React, { CSSProperties, ReactElement } from 'react';
import useInitializeOverlayScrollbar from 'hooks/useInitializeOverlayScrollbar/useInitializeOverlayScrollbar';
import { PartialOptions } from 'overlayscrollbars';

import './virtualOverlayScrollbar.scss';

interface VirtualOverlayScrollbarProps {
	children: ReactElement;
	style?: CSSProperties;
	options: PartialOptions;
}

export default function VirtualOverlayScrollbar({
	children,
	style,
	options,
}: VirtualOverlayScrollbarProps): JSX.Element {
	const { rootRef, setScroller } = useInitializeOverlayScrollbar(options);

	const enhancedChild = React.cloneElement(children, {
		scrollerRef: setScroller,
		'data-overlayscrollbars-initialize': true,
	});

	return (
		<div
			data-overlayscrollbars-initialize
			ref={rootRef}
			className="overlay-scroll-wrapper"
			style={style}
		>
			{enhancedChild}
		</div>
	);
}

VirtualOverlayScrollbar.defaultProps = { style: {} };
