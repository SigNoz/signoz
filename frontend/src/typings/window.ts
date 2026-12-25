import type { WebSettings } from 'types/generated/webSettings';

declare global {
	interface Window {
		pylon: any;
		Appcues: Record<string, any>;
		signozBootData?: { settings: WebSettings | null };
	}
}

export {};
