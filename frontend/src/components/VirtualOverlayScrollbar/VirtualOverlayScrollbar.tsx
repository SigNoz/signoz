import React, { CSSProperties, ReactElement } from 'react';
import useInitializeOverlayScrollbar from 'hooks/useInitializeOverlayScrollbar/useInitializeOverlayScrollbar';
import { PartialOptions } from 'overlayscrollbars';

import './virtualOverlayScrollbar.scss';

interface ScrollerProps {
	scrollerRef: ReturnType<typeof useInitializeOverlayScrollbar>['setScroller'];
	'data-overlayscrollbars-initialize': boolean;
}

interface VirtualOverlayScrollbarProps {
	children: ReactElement;
	style?: CSSProperties;
	options: PartialOptions;
}

const DEFAULT_STYLE = {};

export default function VirtualOverlayScrollbar({
	children,
	style = DEFAULT_STYLE,
	options,
}: VirtualOverlayScrollbarProps): JSX.Element {
	const { rootRef, setScroller } = useInitializeOverlayScrollbar(options);

	const enhancedChild = React.cloneElement(
		children as ReactElement<ScrollerProps>,
		{
			scrollerRef: setScroller,
			'data-overlayscrollbars-initialize': true,
		},
	);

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
