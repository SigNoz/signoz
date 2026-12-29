import { useMemo } from 'react';
import { Blocks, ChevronDown } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dropdown, type DropdownActionItemType } from '@signozhq/ui/dropdown';
import { READ_ONLY_TOOLTIP } from 'components/MarkdownEditor/constants';

import { HELPER_BLOCKS } from './constants';
import type { TemplateSnippet } from './types';

interface HelperBlocksMenuProps {
	onInsert: (snippet: TemplateSnippet) => void;
	disabled: boolean;
}

function HelperBlocksMenu({
	onInsert,
	disabled,
}: HelperBlocksMenuProps): JSX.Element {
	const items = useMemo(
		(): DropdownActionItemType[] =>
			HELPER_BLOCKS.map((block) => ({
				type: 'item',
				value: block.id,
				label: (
					<span data-testid={`template-block-${block.id}`}>{block.label}</span>
				),
				onClick: (): void => onInsert(block),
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
				prefix={<Blocks size={14} />}
				suffix={<ChevronDown size={14} />}
				testId="template-insert-block"
			>
				Insert block
			</Button>
		</Dropdown>
	);
}

export default HelperBlocksMenu;
