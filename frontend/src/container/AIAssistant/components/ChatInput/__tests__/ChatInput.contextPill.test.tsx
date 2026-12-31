import type { ComponentProps } from 'react';
import {
	KnownAssistantSurfaceDTO,
	type ManualReferenceDTO,
} from '@signozhq/noz-client';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { clearDrafts } from '../../../store/useAIAssistantDraftsStore';
import ChatInput from '../ChatInput';
import { serveDashboards } from './__fixtures__/dashboardsList';

const CHAT_ID = 'chat-1';
const NAMES = Array.from({ length: 9 }, (_, index) => `Dashboard ${index + 1}`);

beforeEach(() => {
	clearDrafts();
	serveDashboards(NAMES);
});

type ChatInputProps = ComponentProps<typeof ChatInput>;

describe('ChatInput — context pills', () => {
	it('names the page by its surface and root, and dismisses it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDismissPage = jest.fn() as jest.MockedFunction<
			ChatInputProps['onDismissPage']
		>;
		render(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={jest.fn()}
				page={{
					surface: KnownAssistantSurfaceDTO.servicedetail,
					root: {
						kind: 'service',
						resourceId: 'checkout',
						resourceName: 'checkout',
					},
				}}
				onDismissPage={onDismissPage}
			/>,
		);

		expect(screen.getByTestId('ai-page-pill')).toHaveTextContent(
			'Service :checkout',
		);
		await user.click(screen.getByTestId('ai-page-pill-remove'));

		expect(onDismissPage).toHaveBeenCalledTimes(1);
	});

	it('sends picked resources as mentions', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onSend = jest.fn() as jest.MockedFunction<ChatInputProps['onSend']>;
		render(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={onSend}
				page={null}
				onDismissPage={jest.fn()}
			/>,
		);

		await user.click(screen.getByTestId('ai-chat-input-add-context'));
		await user.click(
			await screen.findByTestId('ai-context-option-Dashboards-d1'),
		);
		await user.click(screen.getByTestId('ai-context-option-Dashboards-d2'));
		await user.type(screen.getByTestId('ai-chat-input-textarea'), 'hi{Enter}');

		const mentions: ManualReferenceDTO[] = NAMES.slice(0, 2).map(
			(name, index) => ({
				kind: 'dashboard',
				resourceId: `d${index + 1}`,
				resourceName: name,
			}),
		);
		expect(onSend).toHaveBeenCalledWith('hi', undefined, mentions);
	});

	it('disables the other options once eight are picked', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<ChatInput
				conversationId={CHAT_ID}
				onSend={jest.fn()}
				page={null}
				onDismissPage={jest.fn()}
			/>,
		);

		await user.click(screen.getByTestId('ai-chat-input-add-context'));
		await screen.findByTestId('ai-context-option-Dashboards-d1');
		for (let id = 1; id <= 8; id += 1) {
			await user.click(screen.getByTestId(`ai-context-option-Dashboards-d${id}`));
		}

		expect(screen.getByTestId('ai-context-option-Dashboards-d9')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		expect(screen.getByTestId('ai-context-option-Dashboards-d8')).toHaveAttribute(
			'aria-disabled',
			'false',
		);
	});
});
