import { Color } from '@signozhq/design-tokens';
import { LogType } from 'components/Logs/LogStateIndicator/LogStateIndicator';

/** 8-bit alpha from a two-digit hex string (e.g. "40" → 64/255). */
function rgbaFromHexColor(hexColor: string, alphaByteHex: string): string {
	const hex = hexColor.replace('#', '');
	const r = parseInt(hex.slice(0, 2), 16);
	const g = parseInt(hex.slice(2, 4), 16);
	const b = parseInt(hex.slice(4, 6), 16);
	const a = parseInt(alphaByteHex, 16) / 255;
	return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function rgbaFromHexColorOpaque(hexColor: string): string {
	return rgbaFromHexColor(hexColor, 'ff');
}

export const getActiveLogBackgroundColor = (
	isDarkMode = true,
	logType?: string,
): string => {
	if (isDarkMode) {
		switch (logType) {
			case LogType.WARN:
				return rgbaFromHexColor(Color.BG_AMBER_500, '20');
			case LogType.ERROR:
				return rgbaFromHexColor(Color.BG_CHERRY_500, '20');
			case LogType.TRACE:
				return rgbaFromHexColor(Color.BG_FOREST_400, '20');
			case LogType.DEBUG:
				return rgbaFromHexColor(Color.BG_AQUA_500, '20');
			case LogType.FATAL:
				return rgbaFromHexColor(Color.BG_SAKURA_500, '20');
			case LogType.INFO:
			default:
				return rgbaFromHexColor(Color.BG_ROBIN_500, '20');
		}
	}
	// Light mode - use lighter background colors
	switch (logType) {
		case LogType.INFO:
			return rgbaFromHexColorOpaque(Color.BG_ROBIN_100);
		case LogType.WARN:
			return rgbaFromHexColorOpaque(Color.BG_AMBER_100);
		case LogType.ERROR:
			return rgbaFromHexColorOpaque(Color.BG_CHERRY_100);
		case LogType.TRACE:
			return rgbaFromHexColorOpaque(Color.BG_FOREST_200);
		case LogType.DEBUG:
			return rgbaFromHexColorOpaque(Color.BG_AQUA_100);
		case LogType.FATAL:
			return rgbaFromHexColorOpaque(Color.BG_SAKURA_100);
		default:
			return rgbaFromHexColorOpaque(Color.BG_VANILLA_300);
	}
};

export const getCustomHighlightBackgroundColor = (): string =>
	rgbaFromHexColor(Color.BG_ROBIN_500, '20');
