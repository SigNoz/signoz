import removeLocalStorageKey from 'api/browser/localstorage/remove';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { LOCALSTORAGE } from 'constants/localStorage';
import { act, AllTheProviders, renderHook } from 'tests/test-utils';

import { useAIAssistantStore } from '../../store/useAIAssistantStore';
import type { SendMessageOptions } from '../../types';
import { useSendMessage } from '../useSendMessage';

const storeSend = useAIAssistantStore.getState().sendMessage;

afterEach(() => {
	useAIAssistantStore.setState({ sendMessage: storeSend });
	removeLocalStorageKey(LOCALSTORAGE.PREFERRED_TIMEZONE);
	jest.restoreAllMocks();
});

describe('useSendMessage', () => {
	it('stamps each send with the time it was pressed, in the selected timezone', async () => {
		setLocalStorageKey(LOCALSTORAGE.PREFERRED_TIMEZONE, 'Asia/Kolkata');
		const sendMessage = jest.fn() as jest.MockedFunction<
			(text: string, options: SendMessageOptions) => Promise<void>
		>;
		useAIAssistantStore.setState({ sendMessage });
		const now = jest.spyOn(Date, 'now');
		const { result } = renderHook(() => useSendMessage(), {
			wrapper: AllTheProviders,
		});

		now.mockReturnValue(1795948200000);
		await act(() => result.current('first', { context: { mentions: [] } }));
		now.mockReturnValue(1795948260000);
		await act(() => result.current('second'));

		expect(sendMessage.mock.calls).toStrictEqual([
			[
				'first',
				{
					context: { mentions: [] },
					timeContext: { capturedAtMs: 1795948200000, timeZone: 'Asia/Kolkata' },
				},
			],
			[
				'second',
				{
					timeContext: { capturedAtMs: 1795948260000, timeZone: 'Asia/Kolkata' },
				},
			],
		]);
	});
});
