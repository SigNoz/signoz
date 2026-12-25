import { CSSProperties, ReactElement, useMemo } from 'react';
import TypicalOverlayScrollbar from 'components/TypicalOverlayScrollbar/TypicalOverlayScrollbar';
import VirtualOverlayScrollbar from 'components/VirtualOverlayScrollbar/VirtualOverlayScrollbar';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { PartialOptions } from 'overlayscrollbars';

type Props = {
	children: ReactElement;
	isVirtual?: boolean;
	style?: CSSProperties;
	options?: PartialOptions;
};

const DEFAULT_OPTIONS = {};

const DEFAULT_STYLE = {};

function OverlayScrollbar({
	children,
	isVirtual = false,
	style = DEFAULT_STYLE,
	options: customOptions = DEFAULT_OPTIONS,
}: Props): any {
	const isDarkMode = useIsDarkMode();
	const options = useMemo(
		() =>
			({
				scrollbars: {
					autoHide: 'scroll',
					theme: isDarkMode ? 'os-theme-light' : 'os-theme-dark',
				},
				...(customOptions || {}),
			}) as PartialOptions,
		[customOptions, isDarkMode],
	);

	if (isVirtual) {
		return (
			<VirtualOverlayScrollbar style={style} options={options}>
				{children}
			</VirtualOverlayScrollbar>
		);
	}

	return (
		<TypicalOverlayScrollbar style={style} options={options}>
			{children}
		</TypicalOverlayScrollbar>
	);
}

export default OverlayScrollbar;
