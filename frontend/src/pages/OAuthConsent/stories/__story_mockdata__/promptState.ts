/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

interface PromptStateArgs {
	request: string;
	consentRequired: boolean;
	dataState?: string;
}

export const showsPrompt = ({
	request,
	consentRequired,
	dataState = 'loaded',
}: PromptStateArgs): boolean =>
	request === 'valid' && consentRequired && dataState === 'loaded';
