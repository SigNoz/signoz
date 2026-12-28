import type { Meta, StoryObj } from '@storybook/react-vite';

import ChartErrorFallback from '../ChartErrorFallback';

const meta = {
	title: 'Charts/Error Fallback',
	component: ChartErrorFallback,
	parameters: { layout: 'padded' },
	render: (): JSX.Element => (
		<div style={{ width: 800, height: 360 }}>
			<ChartErrorFallback />
		</div>
	),
} satisfies Meta<typeof ChartErrorFallback>;

export default meta;

/** What a chart's box shows when drawing it throws. */
export const Default: StoryObj<typeof meta> = {};
