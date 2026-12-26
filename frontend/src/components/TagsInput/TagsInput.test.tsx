import { useState } from 'react';
import { render, screen, userEvent, waitFor } from 'tests/test-utils';

import TagsInput from './TagsInput';

type User = ReturnType<typeof userEvent.setup>;

interface HarnessProps {
	onChange: (tags: string[]) => void;
	initial: string[];
	separators?: RegExp;
}

function Harness({ onChange, initial, separators }: HarnessProps): JSX.Element {
	const [tags, setTags] = useState(initial);
	const [error, setError] = useState('');
	return (
		<>
			<TagsInput
				testId="tags"
				label="Tags"
				placeholder="Add tags"
				separators={separators}
				validate={(tag): string | undefined =>
					tag === 'bad' ? '"bad" is rejected' : undefined
				}
				onValidationError={setError}
				error={error}
				value={tags}
				onChange={(next): void => {
					onChange(next);
					setTags(next);
				}}
			/>
			<button type="button">Save</button>
		</>
	);
}

async function open(
	initial: string[] = [],
	separators?: RegExp,
): Promise<{ user: User; onChange: jest.Mock }> {
	const user = userEvent.setup({ pointerEventsCheck: 0 });
	const onChange = jest.fn();
	render(
		<Harness onChange={onChange} initial={initial} separators={separators} />,
	);
	await user.click(screen.getByTestId('tags'));
	await user.click(await screen.findByTestId('tags-search'));
	return { user, onChange };
}

const settle = (): Promise<void> =>
	new Promise((resolve) => {
		setTimeout(resolve, 10);
	});

describe('TagsInput', () => {
	it('commits the typed text once on Enter', async () => {
		const { user, onChange } = await open();

		await user.keyboard('alpha{Enter}');
		await user.tab();
		await settle();

		expect(onChange.mock.calls).toStrictEqual([[['alpha']]]);
	});

	it('commits the typed text on an outside press', async () => {
		const { user, onChange } = await open();

		await user.keyboard('alpha');
		await user.click(screen.getByRole('button', { name: 'Save' }));

		await waitFor(() => expect(onChange.mock.calls).toStrictEqual([[['alpha']]]));
	});

	it('commits the typed text on Tab', async () => {
		const { user, onChange } = await open();

		await user.keyboard('alpha');
		await user.tab();

		await waitFor(() => expect(onChange.mock.calls).toStrictEqual([[['alpha']]]));
	});

	it('discards the typed text on Escape', async () => {
		const { user, onChange } = await open();

		await user.keyboard('alpha{Escape}');
		await user.tab();
		await settle();

		expect(onChange).not.toHaveBeenCalled();
	});

	it('commits as soon as a separator is typed', async () => {
		const { user, onChange } = await open(['one']);

		await user.keyboard('two,');

		expect(onChange.mock.calls).toStrictEqual([[['one', 'two']]]);
		expect(screen.getByTestId('tags-search')).toHaveValue('');
	});

	it('splits a paste, drops repeats and leaves selected values whole', async () => {
		const { user, onChange } = await open(['a,b']);

		await user.paste(' two, two,, three ');

		expect(onChange.mock.calls).toStrictEqual([[['a,b', 'two', 'three']]]);
	});

	it('does not untick a tag on Enter right after a paste', async () => {
		const { user, onChange } = await open(['one']);

		await user.paste('two,three');
		await user.keyboard('{Enter}');

		expect(onChange.mock.calls).toStrictEqual([[['one', 'two', 'three']]]);
	});

	it('splits on the given separators', async () => {
		const { user, onChange } = await open([], /[,\s]+/);

		await user.paste('two three,four');

		expect(onChange.mock.calls).toStrictEqual([[['two', 'three', 'four']]]);
	});

	it('leaves out a rejected tag and reports why', async () => {
		const { user, onChange } = await open();

		await user.paste('good,bad');

		expect(onChange.mock.calls).toStrictEqual([[['good']]]);
		await expect(
			screen.findByText('"bad" is rejected', {
				selector: '[data-slot="field-row-text"]',
			}),
		).resolves.toBeInTheDocument();
	});
});
