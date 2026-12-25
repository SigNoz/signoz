import {
	type SelectGroupChildType,
	type SelectItemType,
	SelectItemKind,
	type SelectOptionItemType,
} from '@signozhq/ui/select';

import type { ConfigSelectItem } from './ConfigSelect';

// The ui select reads '' as no selection, but an item may carry it (an "Auto" entry).
const EMPTY_ROW_VALUE = '__empty__';

export const toRowValue = (value: string): string => value || EMPTY_ROW_VALUE;

function toMenuItem(item: ConfigSelectItem): SelectOptionItemType {
	const row = {
		type: SelectItemKind.Item,
		value: toRowValue(item.value),
		label: item.label,
		prefix: item.icon,
	};
	return item.disabled
		? { ...row, disabled: true, disabledTooltip: item.tooltip }
		: row;
}

/** Nests items under their `group`, keeping first-seen order; ungrouped stay flat. */
export function toMenuItems(items: ConfigSelectItem[]): SelectItemType[] {
	const rows: SelectItemType[] = [];
	const byGroup = new Map<string, SelectGroupChildType[]>();
	items.forEach((item) => {
		const { group } = item;
		if (!group) {
			rows.push(toMenuItem(item));
			return;
		}
		let members = byGroup.get(group);
		if (!members) {
			members = [];
			byGroup.set(group, members);
			rows.push({
				type: SelectItemKind.Group,
				value: `group-${group}`,
				label: group,
				items: members,
			});
		}
		members.push(toMenuItem(item));
	});
	return rows;
}

/** Lists a saved value the items no longer carry, so the control shows what is stored. */
export function withSavedValue<T extends string>(
	items: ConfigSelectItem<T>[],
	value: T | undefined,
): ConfigSelectItem<T>[] {
	if (!value || items.some((item) => item.value === value)) {
		return items;
	}
	return [...items, { value, label: value }];
}
