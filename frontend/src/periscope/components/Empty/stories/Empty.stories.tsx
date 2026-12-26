import type { Meta, StoryObj } from '@storybook/react-vite';

import { withCanvas } from '@/storybook/decorators/withCanvas';

import { Button } from '@signozhq/ui/button';

import Empty from '../Empty';

interface EmptyStoryProps {
	image: 'default' | 'simple';
	/** Unset shows the default text; set, it ends with a link. */
	description?: string;
	hideDescription: boolean;
	withFooter: boolean;
}

function EmptyStory({
	image,
	description,
	hideDescription,
	withFooter,
}: EmptyStoryProps): JSX.Element {
	const customDescription = description ? (
		<>
			{description} <a href="#empty-description">Learn more</a>
		</>
	) : undefined;

	return (
		<Empty
			image={
				image === 'simple'
					? Empty.PRESENTED_IMAGE_SIMPLE
					: Empty.PRESENTED_IMAGE_DEFAULT
			}
			description={hideDescription ? false : customDescription}
		>
			{withFooter ? (
				<>
					<Button size="md" variant="solid" color="primary">
						Create
					</Button>
					<a href="#empty-footer">Docs</a>
				</>
			) : null}
		</Empty>
	);
}

const meta = {
	title: 'Components/Empty',
	component: EmptyStory,
	decorators: [withCanvas({ maxWidth: 960 })],
	args: { image: 'default', hideDescription: false, withFooter: false },
	argTypes: {
		image: { control: 'inline-radio', options: ['default', 'simple'] },
		description: { control: 'text' },
		hideDescription: { control: 'boolean' },
		withFooter: { control: 'boolean' },
	},
} satisfies Meta<typeof EmptyStory>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The simple image switches to the compact, muted variant. */
export const Simple: Story = {
	args: { image: 'simple' },
};

export const CustomDescription: Story = {
	args: { description: 'No metrics found' },
};

export const WithoutDescription: Story = {
	args: { hideDescription: true },
};

/** Children render in a footer below the description. */
export const WithFooter: Story = {
	args: { withFooter: true, description: 'No dashboards yet' },
};

export const SimpleWithFooter: Story = {
	args: { image: 'simple', withFooter: true },
};
