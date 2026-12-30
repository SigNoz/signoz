export type ContextLinkParam = [key: string, value: string];

export interface ParsedContextLinkUrl {
	baseUrl: string;
	params: ContextLinkParam[];
	/** Params after `#`, where a copied explorer link holds its query. */
	fragmentParams: ContextLinkParam[];
}
