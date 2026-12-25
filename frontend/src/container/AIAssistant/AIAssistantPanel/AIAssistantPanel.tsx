import { useCallback } from 'react';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import { matchRoute } from 'lib/router/matchRoute';
import { getCurrentLocation, navigate } from 'lib/router/navigation';
import { useAppPathname } from 'lib/router/useAppPathname';
import { Tooltip } from '@signozhq/ui/tooltip';
import ROUTES from 'constants/routes';
import { Maximize2, Minus, X } from '@signozhq/icons';
import { BOTTOM_STRIP_HEIGHT } from 'container/BottomStrip';
import { useAIAssistantOpenConversationsStore } from '../store/useAIAssistantOpenConversationsStore';
import { supportChatObstacle } from 'container/BottomStrip/SupportButton/supportChatObstacle';
import { useGlobalEventListener } from 'hooks/useGlobalEventListener';
import { FloatingPanel } from 'periscope/components/FloatingPanel';

import ConversationView from '../ConversationView';
import { useActiveChatTitle } from '../hooks/useActiveChatTitle';
import { clearDrafts } from '../store/useAIAssistantDraftsStore';
import { useAIAssistantStore } from '../store/useAIAssistantStore';
import { VariantContext } from '../VariantContext';

import styles from './AIAssistantPanel.module.scss';

const PANEL_WIDTH = 420;
const PANEL_HEIGHT = 601;
const PANEL_MIN_WIDTH = 380;
const PANEL_MIN_HEIGHT = 500;
const PANEL_MARGIN = 8;
// Screen the default size was designed for; larger screens scale the panel up, keeping its shape.
const DESIGN_SCREEN = { width: 1440, height: 900 };
const PANEL_RESIZE_EDGES = {
	top: true,
	right: true,
	bottom: true,
	left: true,
	topRight: false,
	bottomRight: false,
	bottomLeft: false,
	topLeft: false,
};
const PANEL_AVOID = [supportChatObstacle];

export default function AIAssistantPanel(): JSX.Element | null {
	const pathname = useAppPathname();

	const isOpen = useAIAssistantStore((s) => s.isDrawerOpen);
	const isFullScreenPage = !!matchRoute(pathname, ROUTES.AI_ASSISTANT, {
		exact: true,
	});
	const activeConversationId = useAIAssistantStore(
		(s) => s.activeConversationId,
	);
	const activeThreadId = useAIAssistantStore((s) =>
		s.activeConversationId
			? s.conversations[s.activeConversationId]?.threadId
			: undefined,
	);
	const closeDrawer = useAIAssistantStore((s) => s.closeDrawer);
	const closeChatTab = useAIAssistantOpenConversationsStore((s) => s.close);
	const chatTitle = useActiveChatTitle();

	// Minimize keeps the chat as a strip tab; close drops it until its next reply.
	const handleClose = useCallback((): void => {
		if (activeThreadId) {
			closeChatTab(activeThreadId);
		}
		closeDrawer();
	}, [activeThreadId, closeChatTab, closeDrawer]);

	const handleExpand = useCallback(() => {
		if (!activeConversationId) {
			return;
		}
		closeDrawer();
		// Router state tells AIAssistantPage to skip its mount-time Opened fire:
		// the assistant was already open in the drawer, so this is a surface
		// switch, not a new open. `returnTo` is where its minimize button comes back to.
		const { pathname: returnPath, search } = getCurrentLocation();
		navigate(
			ROUTES.AI_ASSISTANT.replace(':conversationId', activeConversationId),
			{ state: { fromInApp: true, returnTo: `${returnPath}${search}` } },
		);
	}, [activeConversationId, closeDrawer]);

	// Logging out keeps the page loaded, so the next user would find the drafts.
	useGlobalEventListener('LOGOUT', clearDrafts);

	if (!isOpen || isFullScreenPage) {
		return null;
	}

	const availableHeight = Math.max(
		0,
		window.innerHeight - BOTTOM_STRIP_HEIGHT - 2 * PANEL_MARGIN,
	);
	const scale = Math.max(
		1,
		Math.min(
			window.innerWidth / DESIGN_SCREEN.width,
			window.innerHeight / DESIGN_SCREEN.height,
		),
	);
	const panelWidth = Math.round(PANEL_WIDTH * scale);
	const panelHeight = Math.min(
		Math.round(PANEL_HEIGHT * scale),
		availableHeight,
	);

	return (
		<VariantContext.Provider value="panel">
			<FloatingPanel
				isOpen
				className={styles.panel}
				width={panelWidth}
				height={panelHeight}
				minWidth={PANEL_MIN_WIDTH}
				minHeight={Math.min(PANEL_MIN_HEIGHT, availableHeight)}
				enableResizing={PANEL_RESIZE_EDGES}
				keepInViewport
				avoid={PANEL_AVOID}
				defaultPosition={{
					x: window.innerWidth - panelWidth - PANEL_MARGIN,
					y: PANEL_MARGIN + availableHeight - panelHeight,
				}}
			>
				<div className={`${styles.header} floating-panel__drag-handle`}>
					<div className={styles.title}>
						{chatTitle && (
							<Typography
								variant="paragraph"
								size="base"
								weight="bold"
								color="inherit"
								as="span"
								display="block"
								textOverflow="ellipsis"
							>
								{chatTitle}
							</Typography>
						)}
					</div>

					<div className={styles.actions}>
						<Tooltip title="Minimize">
							<Button
								variant="ghost"
								size="sm"
								icon
								color="secondary"
								testId="ai-assistant-panel-minimize"
								onClick={closeDrawer}
								aria-label="Minimize panel"
							>
								<Minus size={14} />
							</Button>
						</Tooltip>

						<Tooltip title="Open full screen">
							<Button
								disabledTooltip="Start a conversation first"
								variant="ghost"
								size="sm"
								icon
								color="secondary"
								onClick={handleExpand}
								disabled={!activeConversationId}
								aria-label="Open full screen"
							>
								<Maximize2 size={14} />
							</Button>
						</Tooltip>

						<Tooltip title="Close">
							<Button
								variant="ghost"
								size="sm"
								icon
								color="secondary"
								testId="ai-assistant-panel-close"
								onClick={handleClose}
								aria-label="Close panel"
							>
								<X size={14} />
							</Button>
						</Tooltip>
					</div>
				</div>

				{activeConversationId && (
					<ConversationView conversationId={activeConversationId} />
				)}
			</FloatingPanel>
		</VariantContext.Provider>
	);
}
