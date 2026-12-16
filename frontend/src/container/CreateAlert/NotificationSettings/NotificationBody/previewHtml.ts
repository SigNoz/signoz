import dompurify from 'dompurify';

/** The preview API returns channel-rendered HTML built from user templates. */
export const sanitizePreviewHtml = (html: string): string =>
	dompurify.sanitize(html, { USE_PROFILES: { html: true } });
