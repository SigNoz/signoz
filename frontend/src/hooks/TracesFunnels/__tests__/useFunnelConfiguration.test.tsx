import { ReactNode, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ENVIRONMENT } from 'constants/env';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { rest, server } from 'mocks-server/server';
import { createInitialStepsData } from 'pages/TracesFunnelDetails/constants';
import {
	FunnelProvider,
	useFunnelContext,
} from 'pages/TracesFunnels/FunnelContext';
import { act, fireEvent, render, screen, waitFor } from 'tests/test-utils';
import { FunnelData } from 'types/api/traceFunnels';

import useFunnelConfiguration from '../useFunnelConfiguration';

const FUNNEL_ID = 'funnel-1';
const DETAILS_KEY = [REACT_QUERY_KEY.GET_FUNNEL_DETAILS, FUNNEL_ID];

const funnel = {
	funnel_id: FUNNEL_ID,
	funnel_name: 'Checkout',
	steps: createInitialStepsData().map((step, index) => ({
		...step,
		service_name: `service-${index}`,
		span_name: `span-${index}`,
	})),
} as unknown as FunnelData;

function Configuration(): JSX.Element {
	const [isSaving, setIsSaving] = useState(false);
	const { handleAddStep } = useFunnelContext();
	useFunnelConfiguration({ funnel, triggerAutoSave: isSaving });

	return (
		<>
			<button type="button" onClick={handleAddStep}>
				Add
			</button>
			<button type="button" onClick={(): void => setIsSaving(true)}>
				Save
			</button>
		</>
	);
}

function Modal({ children }: { children: ReactNode }): JSX.Element {
	const [isOpen, setIsOpen] = useState(true);
	const queryClient = useQueryClient();
	const [stepsInCache, setStepsInCache] = useState(0);
	useState(() => queryClient.setQueryData(DETAILS_KEY, { payload: funnel }));

	return (
		<>
			{isOpen && children}
			<button type="button" onClick={(): void => setIsOpen(false)}>
				Close
			</button>
			<button
				type="button"
				onClick={(): void =>
					setStepsInCache(
						queryClient.getQueryData<{ payload: FunnelData }>(DETAILS_KEY)?.payload
							.steps?.length ?? 0,
					)
				}
			>
				Cached steps: {stepsInCache}
			</button>
		</>
	);
}

describe('useFunnelConfiguration', () => {
	it('saves an edit made right before, and applies the answer after closing', async () => {
		const sentSteps: number[] = [];
		let answer = (): void => {};
		const answered = new Promise<void>((resolve) => {
			answer = resolve;
		});
		server.use(
			rest.put(
				`${ENVIRONMENT.baseURL}/api/v1/trace-funnels/steps/update`,
				async (req, res, ctx) => {
					const { steps } = await req.json();
					sentSteps.push(steps.length);
					await answered;
					return res(ctx.status(200), ctx.json({ data: { ...funnel, steps } }));
				},
			),
		);
		render(
			<Modal>
				<FunnelProvider funnelId={FUNNEL_ID}>
					<Configuration />
				</FunnelProvider>
			</Modal>,
		);

		fireEvent.click(screen.getByText('Add'));
		fireEvent.click(screen.getByText('Save'));
		await waitFor(() => expect(sentSteps).toStrictEqual([3]));

		fireEvent.click(screen.getByText('Close'));
		act(() => answer());

		await waitFor(() => {
			fireEvent.click(screen.getByText(/^Cached steps/));
			expect(screen.getByText('Cached steps: 3')).toBeInTheDocument();
		});
		expect(sentSteps).toStrictEqual([3]);
	});
});
