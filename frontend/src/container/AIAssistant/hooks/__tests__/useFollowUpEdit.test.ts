import {
	InputModeDTO,
	InputStatusDTO,
	type ThreadInputDTO,
} from '@signozhq/noz-client';
import { act, renderHook } from 'tests/test-utils';

import {
	clearDrafts,
	selectDraft,
	useAIAssistantDraftsStore,
} from '../../store/useAIAssistantDraftsStore';
import type { UseFollowUpEditReturn, UseThreadInputsReturn } from '../../types';
import { useFollowUpEdit } from '../useFollowUpEdit';

const queued: ThreadInputDTO = {
	inputId: 'next',
	executionId: 'run',
	mode: InputModeDTO.queue,
	status: InputStatusDTO.queued,
	content: 'Check logs',
	revision: 1,
};
const edit = jest.fn() as jest.MockedFunction<UseThreadInputsReturn['edit']>;

function renderEdit(): {
	result: { current: UseFollowUpEditReturn };
	update: (items: ThreadInputDTO[], isLoaded?: boolean) => void;
} {
	const { result, rerender } = renderHook(
		({ items, isLoaded }: { items: ThreadInputDTO[]; isLoaded: boolean }) =>
			useFollowUpEdit('chat', {
				items,
				isLoaded,
				isChecking: false,
				canSubmit: true,
				isSaving: false,
				error: null,
				submit: jest.fn(),
				edit,
				remove: jest.fn(),
				send: jest.fn(),
			}),
		{ initialProps: { items: [queued], isLoaded: true } },
	);
	return {
		result,
		update: (items, isLoaded = true): void => rerender({ items, isLoaded }),
	};
}

const draftText = (): string =>
	selectDraft(useAIAssistantDraftsStore.getState(), 'chat').text;

beforeEach(() => {
	jest.clearAllMocks();
	clearDrafts();
});

it('keeps a refused edit open and saves it over the latest text next time', async () => {
	edit.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
	const { result, update } = renderEdit();
	act(() => result.current.start(queued));
	act(() => result.current.editing?.setText('Today'));
	const latest = { ...queued, revision: 2, content: 'Edited elsewhere' };
	update([latest]);

	await act(async () => result.current.editing?.save());
	expect(edit).toHaveBeenLastCalledWith(queued, 'Today');
	expect(result.current.editing?.text).toBe('Today');

	await act(async () => result.current.editing?.save());
	expect(edit).toHaveBeenLastCalledWith(latest, 'Today');
	expect(result.current.editing).toBeNull();
});

it.each([
	['changed', 'Check traces', 'Check traces'],
	['unchanged', queued.content, ''],
])(
	'ends the edit once the message is sent, keeping only %s text as a draft',
	(_, text, draft) => {
		const { result, update } = renderEdit();
		act(() => result.current.start(queued));
		act(() => result.current.editing?.setText(text));

		update([]);

		expect(result.current.editing).toBeNull();
		expect(draftText()).toBe(draft);
	},
);

it('keeps the edit while the messages are still loading', () => {
	const { result, update } = renderEdit();
	act(() => result.current.start(queued));
	act(() => result.current.editing?.setText('Today'));

	update([], false);
	update([queued]);

	expect(result.current.editing?.text).toBe('Today');
	expect(draftText()).toBe('');
});

it.each([
	['drops the text once a save lands on a message that then ran', true, ''],
	['keeps the text when the save fails on a message that ran', false, 'Today'],
])('%s', async (_, isSaved, draft) => {
	let settle: (value: boolean) => void = () => undefined;
	edit.mockReturnValueOnce(
		new Promise<boolean>((resolve) => {
			settle = resolve;
		}),
	);
	const { result, update } = renderEdit();
	act(() => result.current.start(queued));
	act(() => result.current.editing?.setText('Today'));
	act(() => void result.current.editing?.save());

	update([]);
	await act(async () => settle(isSaved));

	expect(result.current.editing).toBeNull();
	expect(draftText()).toBe(draft);
});
