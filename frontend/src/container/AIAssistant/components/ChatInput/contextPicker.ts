import {
	BarChart,
	Bell,
	Bug,
	DraftingCompass,
	HardDrive,
	LayoutDashboard,
	Package,
	ScrollText,
	Settings,
} from '@signozhq/icons';
import type { ManualReferenceDTO } from '@signozhq/noz-client';

/** Ordered category tabs shown in the @-mention context picker. */
export const CONTEXT_CATEGORIES = ['Dashboards', 'Alerts', 'Services'] as const;

export type ContextCategory = (typeof CONTEXT_CATEGORIES)[number];

/**
 * Icon per category, shared by the picker tablist and the empty state. `satisfies`
 * keeps the concrete component types so callers can render `<Icon size={n} />`.
 */
export const CONTEXT_CATEGORY_ICONS = {
	Dashboards: LayoutDashboard,
	Alerts: Bell,
	Services: Package,
} satisfies Record<ContextCategory, unknown>;

/** What one item of each category is called, e.g. on its context pill. */
export const CONTEXT_CATEGORY_SINGULAR: Record<ContextCategory, string> = {
	Dashboards: 'Dashboard',
	Alerts: 'Alert',
	Services: 'Service',
};

/** The most mentions one message may carry; the backend rejects more. */
export const MAX_MENTIONS = 8;

/** The mention kind each category sends. */
export const CONTEXT_CATEGORY_KINDS: Record<ContextCategory, string> = {
	Dashboards: 'dashboard',
	Alerts: 'alert',
	Services: 'service',
};

// Maps, not objects: a kind like `constructor` must not resolve to Object.prototype.
const MENTION_KIND_CATEGORIES = new Map<string, ContextCategory>(
	CONTEXT_CATEGORIES.map((category) => [
		CONTEXT_CATEGORY_KINDS[category],
		category,
	]),
);

/** How a sent mention is shown; the server may name a kind this client predates. */
export function getMentionPill({ kind }: ManualReferenceDTO): {
	icon: typeof Package;
	category: string;
} {
	const category = MENTION_KIND_CATEGORIES.get(kind);
	return category
		? {
				icon: CONTEXT_CATEGORY_ICONS[category],
				category: CONTEXT_CATEGORY_SINGULAR[category],
			}
		: { icon: Package, category: kind };
}

const SURFACE_AREA_ICONS = new Map<string, typeof Package>([
	['dashboard', CONTEXT_CATEGORY_ICONS.Dashboards],
	['alert', CONTEXT_CATEGORY_ICONS.Alerts],
	['service', CONTEXT_CATEGORY_ICONS.Services],
	['log', ScrollText],
	['trace', DraftingCompass],
	['metric', BarChart],
	['infrastructure', HardDrive],
	['exception', Bug],
	['settings', Settings],
]);

/** The page pill's icon, by the surface's first segment: the picker's, else the side nav's. */
export function getSurfaceIcon(surface: string): typeof Package {
	return SURFACE_AREA_ICONS.get(surface.split('.')[0]) ?? Package;
}

/**
 * Resolved copy + composer prefill for one render of the context picker's empty
 * state. The picker is tabbed, so a user only ever views one category at a
 * time — each category gets its own onboarding and search-miss copy rather than
 * a single combined "nothing to show" line.
 */
export interface ContextPickerEmptyContent {
	/** Primary line explaining why the list is empty. */
	title: string;
	/** Clickable call to action that prefills (never auto-sends) the composer. */
	ctaLabel: string;
	/**
	 * Text dropped into the composer when the CTA is clicked. When there's no
	 * search query this is just the prefix with a trailing space, leaving the
	 * caret at the end for the user to type the entity name.
	 */
	prefill: string;
}

interface CategoryCopy {
	/** Onboarding line, e.g. "No dashboards yet." */
	emptyTitle: string;
	/** Onboarding CTA label, e.g. "Ask me to create one". */
	emptyCtaLabel: string;
	/** Search-miss line, e.g. `No dashboards match "checkout".` */
	matchTitle: (query: string) => string;
	/** Search-miss CTA label, e.g. `Create a dashboard for "checkout"`. */
	matchCtaLabel: (query: string) => string;
	/**
	 * Composer prefill prefix (with trailing space). The prefill is always
	 * `${prefillPrefix}${query}`, so the search-miss case seeds the query and
	 * the onboarding case leaves only the prefix.
	 */
	prefillPrefix: string;
}

// Services get instrumentation-flavoured copy: the assistant can't "create" a
// service, they come from telemetry, so the CTA points at setup instead.
const CONTEXT_PICKER_COPY: Record<ContextCategory, CategoryCopy> = {
	Dashboards: {
		emptyTitle: 'No dashboards yet.',
		emptyCtaLabel: 'Ask me to create one',
		matchTitle: (query) => `No dashboards match "${query}".`,
		matchCtaLabel: (query) => `Create a dashboard for "${query}"`,
		prefillPrefix: 'Create a dashboard for ',
	},
	Alerts: {
		emptyTitle: 'No alerts yet.',
		emptyCtaLabel: 'Ask me to create one',
		matchTitle: (query) => `No alerts match "${query}".`,
		matchCtaLabel: (query) => `Create an alert for "${query}"`,
		prefillPrefix: 'Create an alert for ',
	},
	Services: {
		emptyTitle: 'No services reporting data yet.',
		emptyCtaLabel: 'Ask me to help set up instrumentation',
		matchTitle: (query) => `No services match "${query}".`,
		matchCtaLabel: (query) => `Set up instrumentation for "${query}"`,
		prefillPrefix: 'Help me set up instrumentation for ',
	},
};

/**
 * Build the empty-state copy for a category. The two states are driven solely
 * by whether a search query is active: a non-empty query yields the search-miss
 * variant, an empty query the onboarding variant.
 */
export function getContextPickerEmptyContent(
	category: ContextCategory,
	query: string,
): ContextPickerEmptyContent {
	const copy = CONTEXT_PICKER_COPY[category];
	const trimmed = query.trim();
	if (trimmed) {
		return {
			title: copy.matchTitle(trimmed),
			ctaLabel: copy.matchCtaLabel(trimmed),
			prefill: `${copy.prefillPrefix}${trimmed}`,
		};
	}
	return {
		title: copy.emptyTitle,
		ctaLabel: copy.emptyCtaLabel,
		prefill: copy.prefillPrefix,
	};
}
