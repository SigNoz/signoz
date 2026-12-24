import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from 'react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { GlobalReducer } from 'types/reducer/globalTime';

import { useServiceMap } from '../useServiceMap';

const URL = 'http://localhost/api/v1/dependency_graph';
const ITEM = {
	parent: 'a',
	child: 'b',
	callCount: 1,
	callRate: 1,
	errorRate: 0,
	p99: 1,
};

const bodies = jest.fn();

const respond = (status: number, child = 'b'): void => {
	server.use(
		rest.post(URL, async (req, res, ctx) => {
			bodies(await req.json());
			return res(ctx.status(status), ctx.json([{ ...ITEM, child }]));
		}),
	);
};

const time = (minTime: number): GlobalReducer =>
	({ minTime, maxTime: 20 }) as GlobalReducer;

const renderServiceMap = (): ReturnType<
	typeof renderHook<ReturnType<typeof useServiceMap>, GlobalReducer>
> => {
	const client = new QueryClient();
	return renderHook((globalTime) => useServiceMap(globalTime, []), {
		initialProps: time(10),
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={client}>{children}</QueryClientProvider>
		),
	});
};

describe('useServiceMap', () => {
	beforeEach(() => bodies.mockClear());

	it('posts the range once and keeps the items while another range loads', async () => {
		respond(200);
		const { result, rerender } = renderServiceMap();

		expect(result.current).toBeUndefined();
		await waitFor(() => expect(result.current).toStrictEqual([ITEM]));
		expect(bodies).toHaveBeenCalledTimes(1);
		expect(bodies).toHaveBeenLastCalledWith({
			start: '10',
			end: '20',
			tags: [],
		});

		respond(200, 'c');
		rerender(time(11));

		expect(result.current).toStrictEqual([ITEM]);
		await waitFor(() => expect(result.current?.[0].child).toBe('c'));
		expect(bodies).toHaveBeenCalledTimes(2);
	});

	it('requests again when the same range is set again', async () => {
		respond(200);
		const { result, rerender } = renderServiceMap();
		await waitFor(() => expect(result.current).toBeDefined());

		rerender(time(10));

		await waitFor(() => expect(bodies).toHaveBeenCalledTimes(2));
	});

	it('keeps the last items when a later request fails, without retrying', async () => {
		respond(200);
		const { result, rerender } = renderServiceMap();
		await waitFor(() => expect(result.current).toBeDefined());

		respond(500);
		rerender(time(11));
		await waitFor(() => expect(bodies).toHaveBeenCalledTimes(2));
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 50));
		});

		expect(result.current).toStrictEqual([ITEM]);
		expect(bodies).toHaveBeenCalledTimes(2);
	});

	it('stays without items when the first request fails', async () => {
		respond(500);
		const { result } = renderServiceMap();
		await waitFor(() => expect(bodies).toHaveBeenCalledTimes(1));
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 50));
		});

		expect(result.current).toBeUndefined();
	});
});
