import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react';
import { useQueryClient } from 'react-query';
import cx from 'classnames';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { Tooltip } from '@signozhq/ui/tooltip';
import type { UploadFile } from 'antd';
import type { ThreadInputMode } from 'api/ai-assistant/threadInputs.types';
import {
	getListDashboardsForUserV2QueryKey,
	useListDashboardsForUserV2,
} from 'api/generated/services/dashboard';
import {
	getListRulesV3QueryKey,
	useListRulesV3,
} from 'api/generated/services/rules';
import type {
	DashboardtypesListedDashboardForUserV2DTO,
	ListDashboardsForUserV2200,
	ListDashboardsForUserV2Params,
	ListRulesV3200,
	ListRulesV3Params,
} from 'api/generated/services/sigNoz.schemas';
import { useQueryService } from 'hooks/useQueryService';
// eslint-disable-next-line
import { useSelector } from 'react-redux';
import { AppState } from 'store/reducers';
import { GlobalReducer } from 'types/reducer/globalTime';

import { MessageAttachment } from '../../types';
import { useVariant } from '../../VariantContext';
import { MessageContext } from '../../../../api/ai-assistant/chat';
import { ArrowUp, AtSign, TriangleAlert, X } from '@signozhq/icons';

import styles from './ChatInput.module.scss';
import ComposerCaret from './ComposerCaret/ComposerCaret';
import ContextPickerEmptyState from './ContextPickerEmptyState';
import ContextPill from './ContextPill/ContextPill';
import EdgeSweep from './EdgeSweep/EdgeSweep';
import InterruptMenu from './InterruptMenu';
import NozPeek from './NozPeek/NozPeek';
import {
	AUTO_CONTEXT_ICONS,
	CONTEXT_CATEGORIES,
	CONTEXT_CATEGORY_ICONS,
	CONTEXT_CATEGORY_SINGULAR,
	CONTEXT_TYPE_LABELS,
	ContextCategory,
} from './contextPicker';

interface ChatInputProps {
	onSend: (
		text: string,
		attachments?: MessageAttachment[],
		contexts?: MessageContext[],
	) => void;
	onSubmitInput?: (
		mode: ThreadInputMode,
		text: string,
		contexts?: MessageContext[],
	) => Promise<boolean>;
	canSteer?: boolean;
	onCancel?: () => void;
	disabled?: boolean;
	/** Keeps the field editable but blocks sending. */
	sendDisabled?: boolean;
	disabledTooltip?: string;
	placeholder?: string;
	/** Focuses the textarea each time it changes. */
	focusRequest?: number;
	isStreaming?: boolean;
	/** When the current stream began; drives the top-edge sweep. */
	streamStartedAt?: number | null;
	/** Noz peeks over the top edge; meant for an empty conversation. */
	showNozPeek?: boolean;
	/**
	 * URL-derived `source: 'auto'` contexts representing the page the user is
	 * currently looking at. Rendered as chips alongside the user's `@`-mention
	 * picks and merged into the outgoing `contexts` array.
	 */
	autoContexts?: MessageContext[];
	/**
	 * Called when the user dismisses an auto-context chip. The parent owns
	 * the dismissed set and is responsible for filtering the next render's
	 * `autoContexts` to exclude the key.
	 */
	onDismissAutoContext?: (key: string) => void;
}

/** Stable identity for an auto-context entry — used as React key + dismissal id. */
export function autoContextKey(ctx: MessageContext): string {
	const page = (ctx.metadata as { page?: string } | null | undefined)?.page;
	return `auto:${ctx.type}:${ctx.resourceId ?? ''}:${page ?? ''}`;
}

/**
 * Friendly label for an auto-derived context chip. We don't fetch resource
 * names from the URL alone, so we lean on the page identity that already
 * lives in `metadata.page`, falling back to the resource type.
 */
function autoContextLabel(ctx: MessageContext): string {
	const page = (ctx.metadata as { page?: string } | null | undefined)?.page;
	switch (page) {
		case 'dashboard_detail':
			return 'Current dashboard';
		case 'panel_edit':
			return 'Editing panel';
		case 'panel_create':
			return 'New panel';
		case 'panel_fullscreen':
			return 'Panel (fullscreen)';
		case 'dashboard_list':
			return 'Dashboards';
		case 'alert_detail':
			return 'Current alert';
		case 'alert_edit':
			return 'Editing alert';
		case 'alert_new':
			return 'New alert';
		case 'alerts_triggered':
			return 'Triggered alerts';
		case 'alert_list':
			return 'Alerts';
		case 'service_detail':
			return 'Current service';
		case 'services_list':
			return 'Services';
		case 'logs_explorer':
			return 'Logs explorer';
		case 'log_detail':
			return 'Log details';
		case 'traces_explorer':
			return 'Traces explorer';
		case 'trace_detail':
			return 'Trace details';
		case 'metrics_explorer':
			return 'Metrics explorer';
		default:
			return ctx.type;
	}
}

const MAX_INPUT_LENGTH = 20000;
const WARNING_THRESHOLD = 15000;
// Cap for the auto-growing composer. Past this, the textarea stops growing
// and starts scrolling internally so the message list above doesn't get
// squeezed in tighter container variants (e.g. the floating panel).
const TEXTAREA_MAX_HEIGHT_PX = 200;
const HOME_SERVICES_INTERVAL = 30 * 60 * 1000;
/**
 * The picker filters client-side, so it pulls one large page instead of
 * paginating. Shared with `getQueryData` below — the params are part of the
 * generated query key, so both sides must use the same object.
 */
const DASHBOARD_LIST_PARAMS: ListDashboardsForUserV2Params = { limit: 1000 };

/** Same as dashboards. 200 is the most the rules list returns per call. */
const ALERT_RULE_LIST_PARAMS: ListRulesV3Params = { limit: 200 };

function dashboardTitle(
	dashboard: DashboardtypesListedDashboardForUserV2DTO,
): string {
	return dashboard.spec.display?.name || dashboard.name || 'Untitled';
}

interface SelectedContextItem {
	category: ContextCategory;
	entityId: string;
	value: string;
}

function toMessageContext(item: SelectedContextItem): MessageContext | null {
	switch (item.category) {
		case 'Dashboards':
			return {
				source: 'mention',
				type: 'dashboard',
				resourceId: item.entityId,
				resourceName: item.value,
			};
		case 'Alerts':
			return {
				source: 'mention',
				type: 'alert',
				resourceId: item.entityId,
				resourceName: item.value,
			};
		case 'Services':
			return {
				source: 'mention',
				type: 'service',
				resourceId: item.entityId,
				resourceName: item.value,
			};
		default:
			return null;
	}
}

interface ContextEntityItem {
	id: string;
	value: string;
}

function fileToDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = (): void => resolve(reader.result as string);
		reader.onerror = reject;
		reader.readAsDataURL(file);
	});
}

export default function ChatInput({
	onSend,
	onSubmitInput,
	canSteer = false,
	onCancel,
	disabled,
	sendDisabled = false,
	disabledTooltip,
	placeholder,
	focusRequest,
	isStreaming = false,
	streamStartedAt = null,
	showNozPeek = false,
	autoContexts,
	onDismissAutoContext,
}: ChatInputProps): JSX.Element {
	const { selectedTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);
	const isCompact = useVariant() === 'panel';
	const [text, setText] = useState('');
	const [pendingFiles, setPendingFiles] = useState<UploadFile[]>([]);
	const [selectedContexts, setSelectedContexts] = useState<
		SelectedContextItem[]
	>([]);
	const [isContextPickerOpen, setIsContextPickerOpen] = useState(false);
	const [activeContextCategory, setActiveContextCategory] =
		useState<ContextCategory>('Dashboards');
	const [pickerSearchQuery, setPickerSearchQuery] = useState('');
	// The picker resets to its first category on every open and close, and the entity queries
	// below are gated on whether it is showing.
	const contextPicker = usePopoverHandle((open) => {
		setIsContextPickerOpen(open);
		setActiveContextCategory('Dashboards');
		setPickerSearchQuery('');
	});
	// Refs to each category tab so we can move DOM focus to the newly-active
	// tab on ArrowUp/ArrowDown. Without this the roving-tabindex pattern
	// stalls: focus stays on the original button (whose closure has the old
	// category), so subsequent arrow keys never advance past the second tab.
	const categoryTabRefs = useRef(
		new Map<ContextCategory, HTMLButtonElement | null>(),
	);
	// Refs to each entity row in the active tab panel, so we can cross from
	// the category tablist (ArrowRight) into the panel and step through
	// entities with ArrowUp/Down. Array is rewritten each render — there's
	// only ever one tab panel mounted so stale indices clear naturally.
	const entityRefs = useRef<(HTMLButtonElement | null)[]>([]);
	const queryClient = useQueryClient();

	// When the picker was opened by typing `@` in the textarea, this holds the
	// span of `@<query>` (start / end indices into `text`). Used both for live
	// filtering of the entity list and for splicing the trigger out of the
	// text once the user picks an item. `null` when the picker is opened via
	// the "Add Context" button (no trigger to strip, no query to filter).
	const [mentionRange, setMentionRange] = useState<{
		start: number;
		end: number;
	} | null>(null);
	const [servicesTimeRange] = useState(() => {
		const now = Date.now();
		return {
			startTime: now - HOME_SERVICES_INTERVAL,
			endTime: now,
		};
	});
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const inputRootRef = useRef<HTMLDivElement>(null);
	const addContextRef = useRef<HTMLButtonElement>(null);

	const capText = useCallback(
		(value: string) => value.slice(0, MAX_INPUT_LENGTH),
		[],
	);

	const syncContextPickerFromText = useCallback(
		(value: string, caret: number) => {
			const beforeCaret = value.slice(0, caret);
			const atIndex = beforeCaret.lastIndexOf('@');
			// `@` only triggers at a word start, so words containing `@` stay plain text.
			if (atIndex < 0 || /\S/.test(beforeCaret.charAt(atIndex - 1))) {
				contextPicker.close();
				setMentionRange(null);
				return;
			}
			const query = beforeCaret.slice(atIndex + 1);
			if (/\s/.test(query)) {
				contextPicker.close();
				setMentionRange(null);
				return;
			}
			// Typed `@`, not pressed: the picker still belongs beside the button it has
			// always hung off, so it is shown against that element rather than the caret.
			if (addContextRef.current) {
				contextPicker.showAt(addContextRef.current);
			}
			setMentionRange({ start: atIndex, end: caret });
		},
		[contextPicker],
	);

	const toggleContextSelection = useCallback(
		(category: ContextCategory, entityId: string, contextValue: string) => {
			const wasSelected = selectedContexts.some(
				(item) => item.category === category && item.entityId === entityId,
			);

			setSelectedContexts((prev) => {
				if (wasSelected) {
					return prev.filter(
						(item) => !(item.category === category && item.entityId === entityId),
					);
				}
				return [...prev, { category, entityId, value: contextValue }];
			});

			// When the user picks an item via the `@` trigger, splice the
			// `@<query>` span out of the textarea so their prose stays clean.
			// Skip on remove (no trigger to strip) and when the picker was
			// opened from the "Add Context" button (no mention range tracked).
			if (!wasSelected && mentionRange) {
				const next =
					text.slice(0, mentionRange.start) + text.slice(mentionRange.end);
				setText(next);
				setMentionRange(null);
			}
		},
		[mentionRange, selectedContexts, text],
	);

	// Empty-state CTA: drop a starter prompt into the composer (never auto-sent)
	// and hand the user the caret at the end so they can finish the sentence.
	const handleContextPrefill = useCallback(
		(prompt: string) => {
			const next = capText(prompt);
			setText(next);
			setMentionRange(null);
			setPickerSearchQuery('');
			contextPicker.close();
			// Defer so React commits the new value before we place the caret.
			requestAnimationFrame(() => {
				const el = textareaRef.current;
				if (!el) {
					return;
				}
				el.focus();
				const end = el.value.length;
				el.setSelectionRange(end, end);
			});
		},
		[capText, contextPicker],
	);

	const focusCategory = useCallback((category: ContextCategory) => {
		setActiveContextCategory(category);
		setPickerSearchQuery('');
		categoryTabRefs.current.get(category)?.focus();
	}, []);

	const handleCategoryKeyDown = useCallback(
		(
			e: React.KeyboardEvent<HTMLButtonElement>,
			category: ContextCategory,
		): void => {
			const total = CONTEXT_CATEGORIES.length;
			const idx = CONTEXT_CATEGORIES.indexOf(category);
			if (e.key === 'ArrowDown') {
				e.preventDefault();
				focusCategory(CONTEXT_CATEGORIES[(idx + 1) % total]);
			} else if (e.key === 'ArrowUp') {
				e.preventDefault();
				focusCategory(CONTEXT_CATEGORIES[(idx - 1 + total) % total]);
			} else if (e.key === 'Home') {
				e.preventDefault();
				focusCategory(CONTEXT_CATEGORIES[0]);
			} else if (e.key === 'End') {
				e.preventDefault();
				focusCategory(CONTEXT_CATEGORIES[total - 1]);
			} else if (e.key === 'ArrowRight') {
				// Cross from tablist into entity panel.
				e.preventDefault();
				entityRefs.current[0]?.focus();
			}
		},
		[focusCategory],
	);

	const handleEntityKeyDown = useCallback(
		(e: React.KeyboardEvent<HTMLButtonElement>, index: number): void => {
			const count = entityRefs.current.length;
			if (count === 0) {
				return;
			}
			const focusAt = (i: number): void => {
				e.preventDefault();
				entityRefs.current[i]?.focus();
			};
			switch (e.key) {
				case 'ArrowDown':
					focusAt((index + 1) % count);
					break;
				case 'ArrowUp':
					focusAt((index - 1 + count) % count);
					break;
				case 'Home':
					focusAt(0);
					break;
				case 'End':
					focusAt(count - 1);
					break;
				case 'ArrowLeft':
					// Cross back to tablist.
					e.preventDefault();
					categoryTabRefs.current.get(activeContextCategory)?.focus();
					break;
				default:
			}
		},
		[activeContextCategory],
	);

	// Focus the textarea when this component mounts (panel/modal open)
	useEffect(() => {
		textareaRef.current?.focus();
	}, []);

	useEffect(() => {
		if (focusRequest) {
			textareaRef.current?.focus();
		}
	}, [focusRequest]);

	// Auto-grow the textarea so long prompts aren't trapped in a 2-line
	// scrolling porthole. Reset to `auto` first to let the field shrink back
	// down when the user deletes content, then snap to scrollHeight capped at
	// TEXTAREA_MAX_HEIGHT_PX (overflow-y: auto in CSS handles the rest).
	useLayoutEffect(() => {
		const el = textareaRef.current;
		if (!el) {
			return;
		}
		el.style.height = 'auto';
		// A hidden composer (a closed drawer, a story swapping in) measures 0.
		// Leaving the height on `auto` keeps the `rows` fallback until there is
		// something real to measure, instead of pinning the field shut.
		if (el.scrollHeight === 0) {
			return;
		}
		el.style.height = `${Math.min(el.scrollHeight, TEXTAREA_MAX_HEIGHT_PX)}px`;
	}, [text]);

	const hasFiles = pendingFiles.length > 0;
	const hasContext = Boolean(autoContexts?.length || selectedContexts.length);
	const cannotSubmit =
		disabled || sendDisabled || !onSubmitInput || !text.trim() || hasFiles;
	const handleSend = useCallback(
		async (mode: ThreadInputMode = 'queue') => {
			const payload = capText(text.trim());
			if (disabled || sendDisabled || (!payload && !hasFiles)) {
				return;
			}

			const userContexts = selectedContexts
				.map(toMessageContext)
				.filter((context): context is MessageContext => context !== null);
			const contexts = [...(autoContexts ?? []), ...userContexts];
			const messageContexts = contexts.length > 0 ? contexts : undefined;

			if (isStreaming) {
				if (
					cannotSubmit ||
					!onSubmitInput ||
					(mode === 'steer' && (!canSteer || hasContext))
				) {
					return;
				}
				if (!(await onSubmitInput(mode, payload, messageContexts))) {
					return;
				}
			} else {
				const attachments: MessageAttachment[] = await Promise.all(
					pendingFiles.map(async (f) => ({
						name: f.name,
						type: f.type ?? 'application/octet-stream',
						dataUrl: f.originFileObj ? await fileToDataUrl(f.originFileObj) : '',
					})),
				);
				onSend(
					payload,
					attachments.length > 0 ? attachments : undefined,
					messageContexts,
				);
				setPendingFiles([]);
			}
			// The user can start another draft before the request finishes.
			setText((current) => (current === text ? '' : current));
			setSelectedContexts((current) =>
				current === selectedContexts ? [] : current,
			);
			textareaRef.current?.focus();
		},
		[
			text,
			pendingFiles,
			hasFiles,
			disabled,
			sendDisabled,
			onSend,
			isStreaming,
			cannotSubmit,
			onSubmitInput,
			canSteer,
			hasContext,
			selectedContexts,
			autoContexts,
			capText,
		],
	);

	const handleKeyDown = useCallback(
		(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
			if (e.key === 'Escape' && isContextPickerOpen) {
				contextPicker.close();
				return;
			}
			if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
				e.preventDefault();
				void handleSend();
			}
		},
		[handleSend, isContextPickerOpen, contextPicker],
	);

	const removeFile = useCallback((uid: string) => {
		setPendingFiles((prev) => prev.filter((f) => f.uid !== uid));
	}, []);

	const removeContext = useCallback(
		(category: ContextCategory, entityId: string) => {
			setSelectedContexts((prev) =>
				prev.filter(
					(item) => !(item.category === category && item.entityId === entityId),
				),
			);
		},
		[],
	);

	// Each list hook fetches only when its picker tab is actively shown,
	// AND treats already-cached data as never stale (`staleTime: Infinity`)
	// so an open with a populated cache doesn't trigger a background
	// refetch. Net effect: assistant-driven fetches happen exactly once
	// per resource list per session, on the first cache miss. Gating on
	// `isContextPickerOpen` (not just `activeContextCategory`) is important
	// — the latter defaults to 'Dashboards' on every mount, so without the
	// picker-open check the dashboards list refetches on every new
	// conversation.
	const {
		data: dashboardsResponse,
		isLoading: isDashboardsLoading,
		isError: isDashboardsError,
	} = useListDashboardsForUserV2(DASHBOARD_LIST_PARAMS, {
		query: {
			enabled: isContextPickerOpen && activeContextCategory === 'Dashboards',
			staleTime: Infinity,
		},
	});

	const {
		data: alertsResponse,
		isLoading: isAlertsLoading,
		isError: isAlertsError,
	} = useListRulesV3(ALERT_RULE_LIST_PARAMS, {
		query: {
			enabled: isContextPickerOpen && activeContextCategory === 'Alerts',
			staleTime: Infinity,
		},
	});

	const {
		data: servicesResponse,
		isLoading: isServicesLoading,
		isFetching: isServicesFetching,
		isError: isServicesError,
	} = useQueryService({
		minTime: servicesTimeRange.startTime * 1e6,
		maxTime: servicesTimeRange.endTime * 1e6,
		selectedTime,
		selectedTags: [],
		options: {
			enabled: isContextPickerOpen && activeContextCategory === 'Services',
			staleTime: Infinity,
		},
	});

	/**
	 * Resolves an auto-context to a human label: dashboard title, alert name,
	 * service name (the service `resourceId` IS the name), or a generic page
	 * label as fallback while the lookup data is still loading.
	 *
	 * Reads passively from the React Query cache via `getQueryData` —
	 * never triggers a fetch. If the cache is empty (e.g. assistant opened
	 * on a page that hasn't loaded the resource list yet), the chip falls
	 * back to a generic label and resolves once the cache fills via the
	 * picker or another page.
	 */
	const resolveAutoContextName = useCallback(
		(ctx: MessageContext): string => {
			if (ctx.type === 'service' && ctx.resourceId) {
				return ctx.resourceId;
			}
			if (ctx.type === 'dashboard' && ctx.resourceId) {
				const cached = queryClient.getQueryData<ListDashboardsForUserV2200>(
					getListDashboardsForUserV2QueryKey(DASHBOARD_LIST_PARAMS),
				);
				const dash = cached?.data?.dashboards?.find((d) => d.id === ctx.resourceId);
				if (dash) {
					return dashboardTitle(dash);
				}
			}
			if (ctx.type === 'alert' && ctx.resourceId) {
				const cached = queryClient.getQueryData<ListRulesV3200>(
					getListRulesV3QueryKey(ALERT_RULE_LIST_PARAMS),
				);
				const rule = cached?.data.rules.find((r) => r.id === ctx.resourceId);
				if (rule?.alert) {
					return rule.alert;
				}
			}
			const page = (
				ctx.metadata as { page?: string; traceId?: string } | null | undefined
			)?.page;
			if (page === 'trace_detail') {
				const traceId = (ctx.metadata as { traceId?: string } | null | undefined)
					?.traceId;
				if (traceId) {
					return `${traceId.slice(0, 8)}…`;
				}
			}
			return autoContextLabel(ctx);
		},
		[queryClient],
	);

	const contextEntitiesByCategory: Record<ContextCategory, ContextEntityItem[]> =
		{
			Dashboards:
				dashboardsResponse?.data?.dashboards?.map((dashboard) => ({
					id: dashboard.id,
					value: dashboardTitle(dashboard),
				})) ?? [],
			Alerts:
				alertsResponse?.data.rules
					.filter((alertRule) => Boolean(alertRule.alert))
					.map((alertRule) => ({
						id: alertRule.id,
						value: alertRule.alert,
					})) ?? [],
			Services:
				servicesResponse
					?.filter((serviceItem) => Boolean(serviceItem.serviceName))
					.map((serviceItem, index) => ({
						id: serviceItem.serviceName || `service-${index}`,
						value: serviceItem.serviceName,
					})) ?? [],
		};

	const contextCategoryStateByCategory: Record<
		ContextCategory,
		{ isLoading: boolean; isError: boolean }
	> = {
		Dashboards: {
			isLoading: isDashboardsLoading,
			isError: isDashboardsError,
		},
		Alerts: {
			isLoading: isAlertsLoading,
			isError: isAlertsError,
		},
		Services: {
			isLoading: isServicesLoading || isServicesFetching,
			isError: isServicesError,
		},
	};

	// Type-ahead filter against the `@<query>` typed in the textarea. When
	// the picker was opened from the "Add Context" button there's no
	// mention query, so fall back to the in-popover search input.
	const rawMentionQuery = mentionRange
		? text.slice(mentionRange.start + 1, mentionRange.end)
		: '';
	const mentionQuery = rawMentionQuery.toLowerCase();
	const activeQuery = mentionQuery || pickerSearchQuery.trim().toLowerCase();
	// Original-case query for empty-state copy + prefill ("checkout", not the
	// lowercased filter key). Mirrors `activeQuery`'s mention-then-search order.
	const displayQuery = rawMentionQuery || pickerSearchQuery.trim();
	const filteredContextOptions = activeQuery
		? contextEntitiesByCategory[activeContextCategory].filter((entity) =>
				entity.value.toLowerCase().includes(activeQuery),
			)
		: contextEntitiesByCategory[activeContextCategory];
	// Truncate the ref array to match the current entity count so that
	// switching from a large category (e.g. 100 dashboards) to a smaller one
	// doesn't leave stale `null` slots from earlier renders. Keyboard nav math
	// already uses `filteredContextOptions.length` for the modulo, so stale
	// slots wouldn't be reached — this is purely housekeeping.
	entityRefs.current.length = filteredContextOptions.length;
	const { isLoading: isActiveContextLoading, isError: isActiveContextError } =
		contextCategoryStateByCategory[activeContextCategory];
	const currentLength = text.length;
	const showTextWarning = currentLength >= WARNING_THRESHOLD;
	const submitHint = disabledTooltip ?? 'Type a message first';
	const followUpHint = hasFiles
		? 'Remove files or wait for this reply to finish'
		: submitHint;

	return (
		<div
			className={cx(styles.input, { [styles.compact]: isCompact })}
			ref={inputRootRef}
		>
			<EdgeSweep startedAt={streamStartedAt} />
			{showNozPeek && <NozPeek />}
			{pendingFiles.length > 0 && (
				<div className={styles.attachments}>
					{pendingFiles.map((f) => (
						<div key={f.uid} className={styles.attachmentChip}>
							<span className={styles.attachmentName}>{f.name}</span>
							<Button
								color="secondary"
								variant="ghost"
								size="sm"
								icon
								onClick={(): void => removeFile(f.uid)}
								aria-label={`Remove ${f.name}`}
							>
								<X size={11} />
							</Button>
						</div>
					))}
				</div>
			)}

			{hasContext && (
				<div className={styles.contextTags}>
					{autoContexts?.map((ctx) => {
						const key = autoContextKey(ctx);
						return (
							<ContextPill
								key={key}
								icon={AUTO_CONTEXT_ICONS[ctx.type]}
								category={CONTEXT_TYPE_LABELS[ctx.type]}
								label={resolveAutoContextName(ctx)}
								onRemove={
									onDismissAutoContext
										? (): void => onDismissAutoContext(key)
										: undefined
								}
							/>
						);
					})}
					{selectedContexts.map((contextItem) => (
						<ContextPill
							key={`${contextItem.category}:${contextItem.entityId}`}
							icon={CONTEXT_CATEGORY_ICONS[contextItem.category]}
							category={CONTEXT_CATEGORY_SINGULAR[contextItem.category]}
							label={contextItem.value}
							onRemove={(): void =>
								removeContext(contextItem.category, contextItem.entityId)
							}
						/>
					))}
				</div>
			)}

			<div className={styles.composer}>
				<textarea
					ref={textareaRef}
					className={styles.textarea}
					data-testid="ai-chat-input-textarea"
					placeholder={
						placeholder ?? (isStreaming ? 'Add a follow-up…' : 'Ask Noz…')
					}
					value={text}
					onChange={(e): void => {
						const next = capText(e.target.value);
						setText(next);
						syncContextPickerFromText(next, e.target.selectionStart ?? next.length);
					}}
					onKeyDown={handleKeyDown}
					disabled={disabled}
					maxLength={MAX_INPUT_LENGTH}
					rows={2}
				/>
				<ComposerCaret textareaRef={textareaRef} value={text} />
			</div>
			{showTextWarning && (
				<output className={styles.charWarning}>
					<TriangleAlert size={12} />
					<span>
						{currentLength}/{MAX_INPUT_LENGTH} characters. Limit is {MAX_INPUT_LENGTH}
						.
					</span>
				</output>
			)}

			<div className={styles.footer}>
				<div className={styles.actions}>
					<Tooltip title="Add context">
						<Button
							ref={addContextRef}
							disabledTooltip={disabledTooltip}
							variant="ghost"
							color="secondary"
							size="sm"
							icon
							disabled={disabled}
							aria-haspopup="dialog"
							aria-expanded={isContextPickerOpen}
							onClick={(event): void =>
								contextPicker.isOpen
									? contextPicker.close()
									: contextPicker.showAt(event.currentTarget)
							}
							testId="ai-chat-input-add-context"
							aria-label="Add context"
						>
							<AtSign size={14} />
						</Button>
					</Tooltip>
					<Popover
						side="top"
						align="end"
						width={532}
						maxWidth="min(92vw, 532px)"
						handle={contextPicker}
						aria-label="Add context"
					>
						<div className={styles.contextPopoverContent}>
							<div className={styles.contextPopoverLeft}>
								<div className={styles.contextPopoverLabel}>Available resources</div>
								<div
									className={styles.contextPopoverCategories}
									role="tablist"
									aria-orientation="vertical"
									aria-label="Context categories"
								>
									{CONTEXT_CATEGORIES.map((category) => {
										const isActive = activeContextCategory === category;
										return (
											<Button
												key={category}
												ref={(el): void => {
													categoryTabRefs.current.set(category, el);
												}}
												type="button"
												variant="ghost"
												color="secondary"
												size="sm"
												id={`ai-context-tab-${category}`}
												testId={`ai-context-tab-${category}`}
												// Single stable panel id shared by every tab: only the
												// active category's tabpanel is rendered, so per-category
												// `aria-controls` ids would point at nonexistent nodes
												// for the two inactive tabs. APG allows a single
												// dynamic panel whose `aria-labelledby` swaps to the
												// active tab.
												aria-controls="ai-context-tabpanel"
												// Roving tabindex: only the active tab participates in
												// the Tab sequence; arrow keys move between tabs.
												tabIndex={isActive ? 0 : -1}
												aria-selected={isActive}
												width="100%"
												onClick={(): void => {
													setActiveContextCategory(category);
													setPickerSearchQuery('');
												}}
												onKeyDown={(e): void => handleCategoryKeyDown(e, category)}
											>
												<span>{category}</span>
											</Button>
										);
									})}
								</div>
							</div>

							<div
								className={styles.contextPopoverRight}
								role="tabpanel"
								id="ai-context-tabpanel"
								aria-labelledby={`ai-context-tab-${activeContextCategory}`}
							>
								<div className={styles.contextPopoverSearch}>
									<Input
										type="text"
										placeholder={`Search ${activeContextCategory.toLowerCase()}…`}
										testId="ai-context-search"
										value={pickerSearchQuery}
										onChange={(e): void => setPickerSearchQuery(e.target.value)}
										// Skip the picker's roving keyboard focus — typing here
										// shouldn't move category selection.
										onKeyDown={(e): void => {
											e.stopPropagation();
										}}
									/>
								</div>
								<div className={styles.contextPopoverEntities}>
									{isActiveContextLoading ? (
										<div className={styles.contextPopoverEmpty}>
											Loading {activeContextCategory.toLowerCase()}...
										</div>
									) : isActiveContextError ? (
										<div className={styles.contextPopoverEmpty}>
											Failed to load {activeContextCategory.toLowerCase()}.
										</div>
									) : filteredContextOptions.length === 0 ? (
										<ContextPickerEmptyState
											category={activeContextCategory}
											query={displayQuery}
											onPrefill={handleContextPrefill}
										/>
									) : (
										filteredContextOptions.map((option, index) => {
											const isSelected = selectedContexts.some(
												(item) =>
													item.category === activeContextCategory &&
													item.entityId === option.id,
											);

											return (
												<Button
													key={option.id}
													ref={(el): void => {
														entityRefs.current[index] = el;
													}}
													type="button"
													variant="ghost"
													color="secondary"
													size="sm"
													aria-pressed={isSelected}
													width="100%"
													testId={`ai-context-option-${activeContextCategory}-${option.id}`}
													onClick={(): void =>
														toggleContextSelection(
															activeContextCategory,
															option.id,
															option.value,
														)
													}
													onKeyDown={(e): void => handleEntityKeyDown(e, index)}
												>
													{option.value}
												</Button>
											);
										})
									)}
								</div>
							</div>
						</div>
					</Popover>

					{isStreaming && onCancel && (
						<InterruptMenu
							canSteer={canSteer}
							hasContext={hasContext}
							disabledReason={cannotSubmit ? followUpHint : undefined}
							onSubmit={handleSend}
							onInterrupt={onCancel}
						/>
					)}
					{!isStreaming && (
						<Tooltip title="Send message">
							<Button
								disabledTooltip={submitHint}
								variant="solid"
								size="sm"
								icon
								color="primary"
								onClick={(): void => void handleSend()}
								testId="ai-chat-input-send"
								disabled={disabled || sendDisabled || (!text.trim() && !hasFiles)}
								aria-label="Send message"
							>
								<ArrowUp size={14} />
							</Button>
						</Tooltip>
					)}
				</div>
			</div>
		</div>
	);
}
