import type { Meta, StoryObj } from '@storybook/react-vite';
import { screen, userEvent, waitFor, within } from 'storybook/test';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { queueOverviewMocks } from './Overview.stories.mocks';

import MessagingQueuesMainPage from '../../MessagingQueuesMainPage';

type OverviewArgs = PageStoryArgs<typeof queueOverviewMocks>;

const pageStory = storyMocks(queueOverviewMocks, { layout: 'app' });

/**
 * Queues with their producers and consumers over the period, failing ones first.
 *
 * Route: `/messaging-queues/overview`.
 */
const meta = {
	title: 'Pages/Messaging Queues/Overview',
	tags: ['play'],
	component: MessagingQueuesMainPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<OverviewArgs>;

export default meta;

type Story = StoryObj<OverviewArgs>;

/** The table fetches before it renders a row, which outlasts the 1s default. */
const untilLoaded = { timeout: 15_000 };

/**
 * Every producer and consumer the workspace traces, across brokers: error rate,
 * p95 and throughput per service, span and destination.
 */
export const Default: Story = {};

/** The same table when a third of the queues are erroring. */
export const FailingQueues: Story = {
	args: { failing: true },
};

/** One queue opened up: its rate, error rate and latency over the range. */
export const QueueDetails: Story = {
	play: async ({ canvasElement }): Promise<void> => {
		// The header is there before the fetch returns, so wait on a body row.
		const firstRow = await waitFor(() => {
			const row = canvasElement.querySelector('tbody tr');
			if (!row) {
				throw new Error('the queue table has not rendered a row yet');
			}

			return row;
		}, untilLoaded);

		const [cell] = within(firstRow as HTMLElement).getAllByRole('cell');
		await userEvent.click(cell);
		await screen.findByText('Request Rate', undefined, untilLoaded);
	},
};
