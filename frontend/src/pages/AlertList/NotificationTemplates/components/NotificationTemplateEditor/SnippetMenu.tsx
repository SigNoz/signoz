import { type ReactElement, useMemo } from 'react';
import { ChevronDown } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dropdown, type DropdownActionItemType } from '@signozhq/ui/dropdown';
import { READ_ONLY_TOOLTIP } from 'components/MarkdownEditor/constants';

import type { TemplateSnippet } from './types';

interface SnippetMenuProps {
	label: string;
	icon: ReactElement;
	snippets: TemplateSnippet[];
	onInsert: (snippet: TemplateSnippet) => void;
	disabled: boolean;
	testId: string;
	/** Prefixes each item's test id, before the snippet's id. */
	itemTestId: string;
}

function SnippetMenu({
	label,
	icon,
	snippets,
	onInsert,
	disabled,
	testId,
	itemTestId,
}: SnippetMenuProps): JSX.Element {
	const items = useMemo(
		(): DropdownActionItemType[] =>
			snippets.map((snippet) => ({
				type: 'item',
				value: snippet.id,
				label: (
					<span data-testid={`${itemTestId}-${snippet.id}`}>{snippet.label}</span>
				),
				onClick: (): void => onInsert(snippet),
			})),
		[snippets, itemTestId, onInsert],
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
				prefix={icon}
				suffix={<ChevronDown size={14} />}
				testId={testId}
			>
				{label}
			</Button>
		</Dropdown>
	);
}

export default SnippetMenu;
