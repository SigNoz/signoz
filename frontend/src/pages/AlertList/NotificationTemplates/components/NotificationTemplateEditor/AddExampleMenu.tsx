import { useMemo } from 'react';
import { ChevronDown, Sparkles } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dropdown, type DropdownActionItemType } from '@signozhq/ui/dropdown';
import { READ_ONLY_TOOLTIP } from 'components/MarkdownEditor/constants';

import { EXAMPLE_TEMPLATES } from './templateHelp';
import type { TemplateSnippet } from './types';

interface AddExampleMenuProps {
	onInsert: (snippet: TemplateSnippet) => void;
	disabled: boolean;
}

function AddExampleMenu({
	onInsert,
	disabled,
}: AddExampleMenuProps): JSX.Element {
	const items = useMemo(
		(): DropdownActionItemType[] =>
			EXAMPLE_TEMPLATES.map((example) => ({
				type: 'item',
				value: example.id,
				label: (
					<span data-testid={`template-example-${example.id}`}>{example.label}</span>
				),
				onClick: (): void => onInsert(example),
			})),
		[onInsert],
	);

	return (
		<Dropdown
			items={items}
			nativeButton
			align="end"
			side="bottom"
			disabled={disabled}
			disabledTooltip={READ_ONLY_TOOLTIP}
		>
			<Button
				type="button"
				variant="outlined"
				color="secondary"
				size="sm"
				prefix={<Sparkles size={14} />}
				suffix={<ChevronDown size={14} />}
				testId="template-add-example"
			>
				Add example
			</Button>
		</Dropdown>
	);
}

export default AddExampleMenu;
