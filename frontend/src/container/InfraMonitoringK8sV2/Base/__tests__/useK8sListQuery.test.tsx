import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from 'tests/test-utils';
import { defaultGlobalTimeStore } from 'store/globalTime/globalTimeStore';

import { InfraMonitoringEntity } from '../../constants';
import type { K8sBaseListResponse, K8sListRequest } from '../types';
import { useK8sListQuery } from '../useK8sListQuery';

const FIRST_PAGE: K8sListRequest = {
	entity: InfraMonitoringEntity.HOSTS,
	page: 1,
	pageSize: 2,
	expression: '',
	orderBy: null,
	groupBy: [],
	status: '',
	podStatus: [],
	nodeReadiness: [],
	containerStatus: [],
	extraQueryKeyParts: [],
};
const hosts: K8sBaseListResponse<string> = { records: ['a', 'b'], total: 3 };

function setup(
	fetchListData: () => Promise<K8sBaseListResponse<string>>,
	request = FIRST_PAGE,
) {
	const queryClient = new QueryClient();
	return renderHook(
		({ request }: { request: K8sListRequest; children?: ReactNode }) =>
			useK8sListQuery({ request, fetchListData }),
		{
			initialProps: { request },
			wrapper: ({ children }) => (
				<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
			),
		},
	);
}

describe('useK8sListQuery', () => {
	beforeEach(() => {
		act(() => defaultGlobalTimeStore.getState().setSelectedTime('30m'));
	});

	it('shows the rows it has while a page of another size loads', async () => {
		const fetchListData = jest
			.fn()
			.mockResolvedValueOnce(hosts)
			.mockReturnValue(new Promise(() => undefined));
		const { result, rerender } = setup(fetchListData);
		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		rerender({ request: { ...FIRST_PAGE, pageSize: 1 } });
		expect(result.current.data?.data).toStrictEqual(['a']);
		expect(result.current.isFetching).toBe(true);

		rerender({ request: { ...FIRST_PAGE, pageSize: 5 } });
		expect(result.current.data?.data).toStrictEqual(['a', 'b']);
	});

	it('shows no rows of another filter or page', async () => {
		const fetchListData = jest
			.fn()
			.mockResolvedValueOnce(hosts)
			.mockReturnValue(new Promise(() => undefined));
		const { result, rerender } = setup(fetchListData);
		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		rerender({ request: { ...FIRST_PAGE, pageSize: 5, status: 'active' } });
		expect(result.current.data).toBeUndefined();

		rerender({ request: { ...FIRST_PAGE, pageSize: 5, page: 2 } });
		expect(result.current.data).toBeUndefined();
	});

	it('shows no rows of a later page of another size, which starts elsewhere', async () => {
		const secondPage = { ...FIRST_PAGE, page: 2 };
		const fetchListData = jest
			.fn()
			.mockResolvedValueOnce(hosts)
			.mockReturnValue(new Promise(() => undefined));
		const { result, rerender } = setup(fetchListData, secondPage);
		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		rerender({ request: { ...secondPage, pageSize: 1 } });

		expect(result.current.data).toBeUndefined();
	});
});
