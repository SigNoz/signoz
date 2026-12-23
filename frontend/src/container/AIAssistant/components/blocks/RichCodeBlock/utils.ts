/** The JSON of an `ai-*` block, or undefined while it is incomplete or invalid. */
export function parseBlockData(raw: string): unknown {
	try {
		return JSON.parse(raw);
	} catch {
		return undefined;
	}
}
