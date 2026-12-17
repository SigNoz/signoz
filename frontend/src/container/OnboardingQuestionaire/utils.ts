const SIGNOZ_TOOLS = new Set(['SigNozSelfHosted', 'SigNozCloud']);

const TIMELINE_QUESTION_BY_TOOL: Record<string, string | null> = {
	SigNozCloud: null,
	SigNozSelfHosted: 'When do you plan to move to SigNoz Cloud?',
	None: 'When do you want this running in production?',
};

const DEFAULT_TIMELINE_QUESTION =
	'What is your timeline for migrating to SigNoz?';

export function isSigNozTool(tool: string | null | undefined): boolean {
	return !!tool && SIGNOZ_TOOLS.has(tool);
}

/** The timeline question for `tool`, or null when it is not asked: no tool yet, or already on SigNoz Cloud. */
export function getTimelineQuestion(
	tool: string | null | undefined,
): string | null {
	if (!tool) {
		return null;
	}
	if (tool in TIMELINE_QUESTION_BY_TOOL) {
		return TIMELINE_QUESTION_BY_TOOL[tool];
	}
	return DEFAULT_TIMELINE_QUESTION;
}
