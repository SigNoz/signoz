import type { Meta, StoryObj } from '@storybook/react-vite';
import { screen, userEvent, waitFor } from 'storybook/test';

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
		// Every row opens the same panel, so the first one will do. The header row
		// is there before the fetch returns, so wait for a body row with data.
		const firstCell = await waitFor(() => {
			const cell = canvasElement.querySelector<HTMLElement>(
				'[data-testid="mq-overview-table"] tbody tr td',
			);

			if (!cell?.textContent?.trim()) {
				throw new Error('the queue table has not rendered a clickable row yet');
			}

			return cell;
		}, untilLoaded);

		// The click handler is on the cells, so a click on the row does not reach it.
		await userEvent.click(firstCell);
		await screen.findByText('Request Rate', undefined, untilLoaded);
	},
};
