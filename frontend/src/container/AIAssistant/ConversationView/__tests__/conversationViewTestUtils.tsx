import type { ManualReferenceDTO } from '@signozhq/noz-client';

export const CHIP_ID = 'recent-errors';
export const CHIP_TEXT = 'Show me recent errors';

export const logEventModuleMock = {
	__esModule: true,
	default: jest.fn(),
};

export const analyticsContextModuleMock = {
	normalizePage: (page: string): string => page,
	useAIAssistantAnalyticsContext: (): unknown => ({ threadId: 'thread-1' }),
};

// ChatInput is heavy; the stub sends one mention and dismisses the page on demand.
export const chatInputModuleMock = {
	__esModule: true,
	default: ({
		streamStartedAt,
		disabled,
		placeholder,
		focusRequest,
		onSend,
		onDismissPage,
	}: {
		streamStartedAt?: number | null;
		disabled?: boolean;
		placeholder?: string;
		focusRequest?: number;
		onSend: (
			text: string,
			attachments: undefined,
			mentions: ManualReferenceDTO[],
		) => void;
		onDismissPage?: () => void;
	}): JSX.Element => (
		<div
			data-testid="chat-input"
			data-stream-started-at={streamStartedAt ?? ''}
			data-disabled={String(Boolean(disabled))}
			data-placeholder={placeholder ?? ''}
			data-focus-request={focusRequest ?? 0}
		>
			<button
				type="button"
				data-testid="send-with-mention"
				aria-label="Send with a mention"
				onClick={(): void =>
					onSend('Why is cart slow?', undefined, [
						{ kind: 'service', resourceId: 'cart', resourceName: 'cart' },
					])
				}
			/>
			<button
				type="button"
				data-testid="dismiss-page"
				aria-label="Dismiss the page"
				onClick={(): void => onDismissPage?.()}
			/>
		</div>
	),
};

export const skeletonModuleMock = {
	__esModule: true,
	default: (): JSX.Element => <div data-testid="skeleton" />,
};

// VirtualizedMessages renders the real empty-state chips; stub only its
// never-rendered-in-empty-state children and the virtual list.
export const nozModuleMock = {
	__esModule: true,
	default: (): JSX.Element => <div data-testid="noz" />,
};

export const dotGridModuleMock = {
	__esModule: true,
	default: ({
		onGameChange,
	}: {
		onGameChange?: (isPlaying: boolean) => void;
	}): JSX.Element => (
		<>
			<button
				type="button"
				aria-label="Start Snake"
				data-testid="start-snake"
				onClick={(): void => onGameChange?.(true)}
			/>
			<button
				type="button"
				aria-label="End Snake"
				data-testid="end-snake"
				onClick={(): void => onGameChange?.(false)}
			/>
		</>
	),
};

export const messageBubbleModuleMock = {
	__esModule: true,
	default: (): null => null,
};

export const streamingMessageModuleMock = {
	__esModule: true,
	default: (): null => null,
};

export const virtuosoModuleMock = {
	__esModule: true,
	Virtuoso: (): null => null,
};

export const emptyStateChipsModuleMock = {
	useEmptyStateChips: (): { chips: { id: string; text: string }[] } => ({
		chips: [{ id: CHIP_ID, text: CHIP_TEXT }],
	}),
};
