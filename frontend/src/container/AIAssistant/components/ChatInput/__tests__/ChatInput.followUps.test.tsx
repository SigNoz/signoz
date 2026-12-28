import type { ComponentProps, ContextType } from 'react';
import { InputModeDTO, type ManualReferenceDTO } from '@signozhq/noz-client';
import type { DashboardtypesListedDashboardForUserV2DTO } from 'api/generated/services/sigNoz.schemas';
import { rest, server } from 'mocks-server/server';
import { holdResponse } from 'tests/holdResponse';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import { clearDrafts } from '../../../store/useAIAssistantDraftsStore';
import { VariantContext } from '../../../VariantContext';
import ChatInput from '../ChatInput';

type Props = Required<ComponentProps<typeof ChatInput>>;
const onSend = jest.fn() as jest.MockedFunction<Props['onSend']>;
const onCancel = jest.fn() as jest.MockedFunction<Props['onCancel']>;
const onSubmitInput = jest.fn() as jest.MockedFunction<Props['onSubmitInput']>;

function renderComposer(
	variant: ContextType<typeof VariantContext> = 'page',
): ReturnType<typeof userEvent.setup> {
	render(
		<VariantContext.Provider value={variant}>
			<ChatInput
				conversationId="chat"
				isStreaming
				onSend={onSend}
				onSubmitInput={onSubmitInput}
				onCancel={onCancel}
				page={null}
				onDismissPage={jest.fn()}
			/>
		</VariantContext.Provider>,
	);
	return userEvent.setup(NO_DELAY_USER_EVENT);
}

beforeEach(() => {
	jest.clearAllMocks();
	clearDrafts();
	onSubmitInput.mockResolvedValue(true);
});

it('queues Enter without stopping the reply', async () => {
	const user = renderComposer('panel');
	const draft = screen.getByTestId('ai-chat-input-textarea');
	await user.type(draft, 'Check logs');
	await user.click(screen.getByTestId('ai-chat-input-stop'));
	const steer = await screen.findByTestId('ai-chat-input-steer');
	expect(steer).not.toHaveAttribute('aria-disabled', 'true');
	await user.keyboard('{Escape}');
	expect(onSubmitInput).not.toHaveBeenCalled();
	expect(draft).toHaveValue('Check logs');

	await user.click(draft);
	await user.keyboard('{Enter}');
	expect(onSubmitInput).toHaveBeenCalledWith(
		InputModeDTO.queue,
		'Check logs',
		undefined,
	);
	await waitFor(() => expect(draft).toHaveValue(''));
	expect(onSend).not.toHaveBeenCalled();
	expect(onCancel).not.toHaveBeenCalled();
});

it('steers with text only from the modal', async () => {
	const user = renderComposer('modal');
	const draft = screen.getByTestId('ai-chat-input-textarea');
	await user.type(draft, 'Use UTC');
	expect(screen.queryByTestId('ai-chat-input-steer')).not.toBeInTheDocument();
	await user.click(screen.getByTestId('ai-chat-input-stop'));
	await user.click(await screen.findByTestId('ai-chat-input-steer'));
	expect(onSubmitInput).toHaveBeenCalledWith(
		InputModeDTO.steer,
		'Use UTC',
		undefined,
	);
	await waitFor(() => expect(draft).toHaveValue(''));
	expect(onSend).not.toHaveBeenCalled();
	expect(onCancel).not.toHaveBeenCalled();
});

it('steers with the selected dashboard and keeps it if the save fails', async () => {
	const dashboard: Pick<
		DashboardtypesListedDashboardForUserV2DTO,
		'id' | 'spec'
	> = {
		id: 'payments',
		spec: { display: { name: 'Payments' } },
	};
	server.use(
		rest.get('http://localhost/api/v2/users/me/dashboards', (_, res, ctx) =>
			res(ctx.json({ status: 'success', data: { dashboards: [dashboard] } })),
		),
	);
	onSubmitInput.mockResolvedValueOnce(false);
	const user = renderComposer('panel');
	const draft = screen.getByTestId('ai-chat-input-textarea');
	await user.type(draft, 'Compare');
	await user.click(screen.getByTestId('ai-chat-input-add-context'));
	await user.click(
		await screen.findByTestId('ai-context-option-Dashboards-payments'),
	);
	await user.keyboard('{Escape}');
	await user.click(screen.getByTestId('ai-chat-input-stop'));
	await user.click(await screen.findByTestId('ai-chat-input-steer'));

	const selected: ManualReferenceDTO = {
		kind: 'dashboard',
		resourceId: 'payments',
		resourceName: 'Payments',
	};
	expect(onSubmitInput).toHaveBeenCalledWith(InputModeDTO.steer, 'Compare', [
		selected,
	]);
	expect(draft).toHaveValue('Compare');
	expect(screen.getByTestId('ai-context-pill')).toHaveTextContent('Payments');
	await user.click(draft);
	await user.keyboard('{Enter}');
	expect(onSubmitInput).toHaveBeenLastCalledWith(InputModeDTO.queue, 'Compare', [
		selected,
	]);
	await waitFor(() => expect(draft).toHaveValue(''));
	expect(screen.queryByTestId('ai-context-pill')).not.toBeInTheDocument();
});

it('can interrupt with an empty draft while message actions are disabled', async () => {
	const user = renderComposer();
	await user.click(screen.getByTestId('ai-chat-input-stop'));
	expect(onCancel).not.toHaveBeenCalled();
	const queue = await screen.findByTestId('ai-chat-input-queue');
	expect(queue).toHaveAttribute('aria-disabled', 'true');
	expect(screen.getByTestId('ai-chat-input-steer')).toHaveAttribute(
		'aria-disabled',
		'true',
	);
	await user.click(screen.getByTestId('ai-chat-input-interrupt'));
	expect(onCancel).toHaveBeenCalledTimes(1);
	expect(onSubmitInput).not.toHaveBeenCalled();
});

it('leaves a failed queue submission in the composer for retry', async () => {
	onSubmitInput.mockResolvedValue(false);
	const user = renderComposer();
	const draft = screen.getByTestId('ai-chat-input-textarea');
	await user.type(draft, 'Next');
	await user.click(screen.getByTestId('ai-chat-input-stop'));
	await user.click(await screen.findByTestId('ai-chat-input-queue'));
	expect(onSubmitInput).toHaveBeenCalledWith(
		InputModeDTO.queue,
		'Next',
		undefined,
	);
	expect(draft).toHaveValue('Next');
	expect(onCancel).not.toHaveBeenCalled();
});

it('keeps newer text typed while a queue request is pending', async () => {
	const { held, release } = holdResponse();
	onSubmitInput.mockReturnValueOnce(held.then(() => true));
	const user = renderComposer();
	const draft = screen.getByTestId('ai-chat-input-textarea');
	await user.type(draft, 'Logs{Enter}');
	await user.clear(draft);
	await user.type(draft, 'Errors');
	await act(async () => {
		release();
		await held;
	});
	expect(onSubmitInput).toHaveBeenCalledWith(
		InputModeDTO.queue,
		'Logs',
		undefined,
	);
	expect(draft).toHaveValue('Errors');
});
