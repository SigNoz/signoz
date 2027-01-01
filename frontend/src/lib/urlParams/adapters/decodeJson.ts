/** `null` when the value is not JSON. */
export function decodeJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

/**
 * `URLSearchParams.get` has already decoded once. Links encoded twice need a
 * second decode. `null` when the value is not JSON.
 */
export function decodeJsonUpToTwice(raw: string): unknown {
	try {
		return JSON.parse(raw);
	} catch {
		try {
			return JSON.parse(decodeURIComponent(raw));
		} catch {
			return null;
		}
	}
}
