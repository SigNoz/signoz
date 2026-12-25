import { ReactElement, useState } from 'react';
import { Collapse } from '@signozhq/ui/collapse';

import { AIThreadMessageProps } from '../../AIThreadMessage/AIThreadMessage';
import { ThreadMessage } from '../../AIThreadMessage/types';
import MessagesSection from '../../SpanMessages/MessagesSection';
import { ThreadView } from '../../TraceDetailsThread/types';
import ThreadViewToggle from '../../TraceDetailsThread/ThreadViewToggle';

interface MessagesAccordionProps extends Pick<
	AIThreadMessageProps,
	'messageType' | 'canLinkToToolCall' | 'onToolLinkClick'
> {
	icon: ReactElement;
	title: string;
	messages: ThreadMessage[];
	testId: string;
}

function MessagesAccordion({
	icon,
	title,
	messages,
	testId,
	messageType,
	canLinkToToolCall,
	onToolLinkClick,
}: MessagesAccordionProps): JSX.Element | null {
	const [isOpen, setIsOpen] = useState(false);
	const [view, setView] = useState(ThreadView.Formatted);

	if (messages.length === 0) {
		return null;
	}

	return (
		<section>
			<Collapse
				size="sm"
				variant="outlined"
				testId={testId}
				expanded={isOpen}
				onExpandedChange={setIsOpen}
				prefix={icon}
				title={title}
				headerSuffix={
					isOpen && (
						<ThreadViewToggle
							value={view}
							onChange={setView}
							testId={`${testId}-view-toggle`}
						/>
					)
				}
			>
				<MessagesSection
					view={view}
					messages={messages}
					testId={`${testId}-body`}
					messageType={messageType}
					canLinkToToolCall={canLinkToToolCall}
					onToolLinkClick={onToolLinkClick}
				/>
			</Collapse>
		</section>
	);
}

export default MessagesAccordion;
