import { parseAsStringEnum } from 'nuqs';

export const TAB_KEY = 'tab';
export const MAPPINGS_TAB = 'attribute-mappings';
export const TEST_TAB = 'test';
export type AttributeMappingTab = typeof MAPPINGS_TAB | typeof TEST_TAB;

export const TAB_PARSER = parseAsStringEnum<AttributeMappingTab>([
	MAPPINGS_TAB,
	TEST_TAB,
]).withDefault(MAPPINGS_TAB);

/** The open tab as the assistant knows it; its keys can't hold a hyphen. */
export const ASSISTANT_VIEWS: Record<AttributeMappingTab, string> = {
	[MAPPINGS_TAB]: 'attribute_mappings',
	[TEST_TAB]: 'test',
};
