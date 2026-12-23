import { ReactNode, useState } from 'react';
import {
	ChevronDown,
	ChevronRight,
	EyeClosed,
	EyeOpen,
	Trash2,
} from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import Row from 'periscope/components/Row/Row';

import { QueryWrapper } from 'container/QueryBuilder/rawQueryEditors/styles';

import 'container/QueryBuilder/rawQueryEditors/QueryHeader.styles.scss';

interface IQueryHeaderProps {
	disabled: boolean;
	onDisable: VoidFunction;
	name: string;
	deletable: boolean;
	onDelete: VoidFunction;
	children: ReactNode;
}

function QueryHeader({
	disabled,
	onDisable,
	name,
	onDelete,
	deletable,
	children,
}: IQueryHeaderProps): JSX.Element {
	const [collapse, setCollapse] = useState(false);
	return (
		<QueryWrapper className="query-header-container">
			<Row style={{ justifyContent: 'space-between', marginBottom: '0.4rem' }}>
				<Row>
					<Button
						variant="outlined"
						color="secondary"
						size="md"
						prefix={disabled ? <EyeClosed size="md" /> : <EyeOpen size="md" />}
						onClick={onDisable}
					>
						{name}
					</Button>
					<Button
						variant="outlined"
						color="secondary"
						size="md"
						icon
						aria-label={collapse ? 'Expand query' : 'Collapse query'}
						onClick={(): void => setCollapse(!collapse)}
					>
						{collapse ? <ChevronRight size="md" /> : <ChevronDown size="md" />}
					</Button>
				</Row>

				{deletable && (
					<Button
						variant="solid"
						color="danger"
						size="md"
						icon
						aria-label="Delete query"
						onClick={onDelete}
					>
						<Trash2 size="md" />
					</Button>
				)}
			</Row>
			{!collapse && children}
		</QueryWrapper>
	);
}

export default QueryHeader;
