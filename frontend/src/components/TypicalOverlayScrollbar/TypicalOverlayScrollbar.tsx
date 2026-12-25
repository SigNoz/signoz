import { CSSProperties, ReactElement } from 'react';
import { PartialOptions } from 'overlayscrollbars';
import { OverlayScrollbarsComponent } from 'overlayscrollbars-react';

import './typicalOverlayScrollbar.scss';

interface Props {
	children: ReactElement;
	style?: CSSProperties;
	options?: PartialOptions;
}

const DEFAULT_OPTIONS = {};

const DEFAULT_STYLE = {};

export default function TypicalOverlayScrollbar({
	children,
	style = DEFAULT_STYLE,
	options = DEFAULT_OPTIONS,
}: Props): ReturnType<typeof OverlayScrollbarsComponent> {
	return (
		<OverlayScrollbarsComponent
			defer
			options={options}
			style={style}
			className="overlay-scrollbar"
			data-testid="overlay-scrollbar"
			data-overlayscrollbars-initialize
		>
			{children}
		</OverlayScrollbarsComponent>
	);
}
