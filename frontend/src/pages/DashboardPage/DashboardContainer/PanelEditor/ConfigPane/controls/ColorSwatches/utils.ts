import Color from 'color';

/** The color picker reads hex only, and older panels store CSS names such as `Red`. */
export function toHexColor(value: string): string {
	if (value.startsWith('#')) {
		return value;
	}
	try {
		return Color(value.toLowerCase()).hex();
	} catch {
		return value;
	}
}
