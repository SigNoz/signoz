export function encodeBase64(text: string): string {
	const bytes = new TextEncoder().encode(text);
	return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

// Accepts URL-safe and unpadded input and skips foreign characters, as saved URLs may hold them.
export function decodeBase64(value: string): string {
	const base64 = value
		.replace(/-/g, '+')
		.replace(/_/g, '/')
		.replace(/[^A-Za-z0-9+/]/g, '');
	return new TextDecoder().decode(
		Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)),
	);
}
