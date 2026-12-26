import type { WebSettings } from 'types/generated/webSettings';

declare global {
	interface Window {
		pylon: any;
		Appcues: Record<string, any>;
		signozBootData?: { settings: WebSettings | null };
		/** Set while a background preload starts its imports. Read by backgroundPreloadPlugin. */
		deferPreload?: (download: () => Promise<void> | undefined) => Promise<void>;
	}

	/** Network Information API, Chromium only. */
	interface Navigator {
		readonly connection?: { saveData: boolean; effectiveType: string };
	}
}
