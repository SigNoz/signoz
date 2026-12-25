import React from 'react';
import { ChevronDown, ChevronRight } from '@signozhq/icons';
import Flex from 'periscope/components/Flex/Flex';

function TableExpandIcon<T>({
	expanded,
	onExpand,
	record,
}: TableExpandIconProps<T>): JSX.Element {
	const handleOnExpand = (
		e: React.MouseEvent<HTMLElement, MouseEvent>,
	): void => {
		onExpand(record, e);
	};

	if (expanded) {
		return (
			<Flex
				align="center"
				justify="center"
				data-testid="pipeline-row-collapse"
				onClick={handleOnExpand}
			>
				<ChevronDown size="2xl" />
			</Flex>
		);
	}
	return (
		<Flex
			align="center"
			justify="center"
			data-testid="pipeline-row-expand"
			onClick={handleOnExpand}
		>
			<ChevronRight size="2xl" />
		</Flex>
	);
}

interface TableExpandIconProps<T> {
	expanded: boolean;
	onExpand: (record: T, e: React.MouseEvent<HTMLElement>) => void;
	record: T;
}

export default TableExpandIcon;
