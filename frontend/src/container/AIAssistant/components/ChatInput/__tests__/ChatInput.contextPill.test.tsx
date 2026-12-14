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

import ChatInput from '../ChatInput';

const mockDashboards = Array.from({ length: 9 }, (_, index) => ({
	id: `d${index + 1}`,
	name: `Dashboard ${index + 1}`,
	spec: { display: { name: `Dashboard ${index + 1}` } },
}));

jest.mock('api/generated/services/dashboard', () => ({
	useListDashboardsForUserV2: (): unknown => ({
		data: { data: { dashboards: mockDashboards } },
		isLoading: false,
		isError: false,
	}),
}));

type ChatInputProps = ComponentProps<typeof ChatInput>;

describe('ChatInput — context pills', () => {
	it('names the page by its surface and root, and dismisses it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDismissPage = jest.fn() as jest.MockedFunction<
			NonNullable<ChatInputProps['onDismissPage']>
		>;
		render(
			<ChatInput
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

	it('sends picked resources as mentions, and disables the rest at eight', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onSend = jest.fn() as jest.MockedFunction<ChatInputProps['onSend']>;
		render(<ChatInput onSend={onSend} />);

		await user.click(screen.getByTestId('ai-chat-input-add-context'));
		for (const { id } of mockDashboards.slice(0, 8)) {
			await user.click(screen.getByTestId(`ai-context-option-Dashboards-${id}`));
		}

		expect(screen.getByTestId('ai-context-option-Dashboards-d9')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		expect(screen.getByTestId('ai-context-option-Dashboards-d8')).toHaveAttribute(
			'aria-disabled',
			'false',
		);
		await user.type(screen.getByTestId('ai-chat-input-textarea'), 'hi{Enter}');

		const mentions: ManualReferenceDTO[] = mockDashboards
			.slice(0, 8)
			.map(({ id, name }) => ({
				kind: 'dashboard',
				resourceId: id,
				resourceName: name,
			}));
		expect(onSend).toHaveBeenCalledWith('hi', undefined, mentions);
	});
});
