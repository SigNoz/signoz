import type { Meta, StoryObj } from '@storybook/react-vite';

import ChartErrorFallback from '../ChartErrorFallback';

import styles from './ChartErrorFallback.stories.module.scss';

const meta = {
	title: 'Charts/Error Fallback',
	component: ChartErrorFallback,
	parameters: { layout: 'padded' },
	render: (): JSX.Element => (
		<div className={styles.box}>
			<ChartErrorFallback />
		</div>
	),
} satisfies Meta<typeof ChartErrorFallback>;

export default meta;

/** What a chart's box shows when drawing it throws. */
export const Default: StoryObj<typeof meta> = {};
