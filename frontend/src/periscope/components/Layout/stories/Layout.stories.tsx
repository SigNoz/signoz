import type { Meta, StoryObj } from '@storybook/react-vite';

import { withCanvas } from '@/storybook/decorators/withCanvas';

import Layout from '../Layout';
import styles from './Layout.stories.module.scss';

interface LayoutStoryProps {
	hasSider?: boolean;
	showHeader: boolean;
	showFooter: boolean;
	contentLines: number;
}

function LayoutStory({
	hasSider,
	showHeader,
	showFooter,
	contentLines,
}: LayoutStoryProps): JSX.Element {
	const lines = Array.from({ length: contentLines }, (_, index) => (
		// Lines are positional fixtures with no identity of their own.
		// eslint-disable-next-line react/no-array-index-key
		<p key={index}>Content line {index + 1}</p>
	));

	return (
		<div className={styles.frame}>
			<Layout hasSider={hasSider}>
				{hasSider && <div className={styles.aside} />}
				<Layout>
					{showHeader && (
						<Layout.Header>
							Header <a href="#layout-header">link</a>
						</Layout.Header>
					)}
					<Layout.Content>
						<a href="#layout-content">link</a>
						{lines}
					</Layout.Content>
					{showFooter && (
						<Layout.Footer>
							Footer <a href="#layout-footer">link</a>
						</Layout.Footer>
					)}
				</Layout>
				{hasSider && <Layout.Content>Side</Layout.Content>}
			</Layout>
		</div>
	);
}

const meta = {
	title: 'Components/Layout',
	component: LayoutStory,
	decorators: [withCanvas({ maxWidth: 1200 })],
	args: {
		hasSider: false,
		showHeader: true,
		showFooter: true,
		contentLines: 3,
	},
	argTypes: {
		hasSider: { control: 'boolean' },
		showHeader: { control: 'boolean' },
		showFooter: { control: 'boolean' },
		contentLines: { control: { type: 'range', min: 0, max: 30 } },
	},
} satisfies Meta<typeof LayoutStory>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** `hasSider` lays children out in a row; nested layouts and content shrink to fit. */
export const HasSider: Story = {
	args: { hasSider: true },
};

export const ContentOnly: Story = {
	args: { showHeader: false, showFooter: false },
};

/** Content shrinks below its own height rather than pushing the footer out. */
export const Overflowing: Story = {
	args: { contentLines: 30 },
};
