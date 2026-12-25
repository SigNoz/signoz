import { ChangeEvent } from 'react';
import { Color } from '@signozhq/design-tokens';
import { Input } from '@signozhq/ui/input';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Popover } from '@signozhq/ui/popover';
import { Typography } from '@signozhq/ui/typography';
import { ArrowDownWideNarrow, Check, Plus, Search } from '@signozhq/icons';
import { useAppContext } from 'providers/App/App';

interface SearchBarProps {
	searchQuery: string;
	sortOrder: {
		columnKey: string;
		order: 'ascend' | 'descend';
	};
	onSearch: (e: ChangeEvent<HTMLInputElement>) => void;
	onSort: (key: string) => void;
	onCreateFunnel: () => void;
}

function SearchBar({
	searchQuery,
	sortOrder,
	onSearch,
	onSort,
	onCreateFunnel,
}: SearchBarProps): JSX.Element {
	const { hasEditPermission } = useAppContext();

	return (
		<div className="search">
			<Popover
				side="bottom"
				align="end"
				width={140}
				nativeButton
				trigger={
					<Button
						variant="outlined"
						color="secondary"
						size="md"
						testId="traces-funnels-sort-btn"
						prefix={<ArrowDownWideNarrow size={12} data-testid="sort-by" />}
					>
						Sort
					</Button>
				}
			>
				<div className="sort-popover-content">
					<Typography
						variant="uppercase"
						size="small"
						weight="bold"
						color="secondary"
						as="span"
						display="inline-block"
						paddingTop={6}
						paddingRight={8}
						paddingBottom={3}
						paddingLeft={7}
						textOverflow="wrap"
					>
						Sort By
					</Typography>
					<Button
						variant="ghost"
						color="secondary"
						size="md"
						width="100%"
						onClick={(): void => onSort('created_at')}
						suffix={
							sortOrder.columnKey === 'created_at' ? <Check size={14} /> : undefined
						}
					>
						Last created
					</Button>
					<Button
						variant="ghost"
						color="secondary"
						size="md"
						width="100%"
						onClick={(): void => onSort('updated_at')}
						suffix={
							sortOrder.columnKey === 'updated_at' ? <Check size={14} /> : undefined
						}
					>
						Last updated
					</Button>
				</div>
			</Popover>
			<div className="search__input">
				<Input
					testId="traces-funnels-search"
					placeholder="Search by name, description, or tags..."
					prefix={
						<Search
							size={12}
							color={Color.BG_VANILLA_400}
							style={{ opacity: '0.4' }}
						/>
					}
					value={searchQuery}
					onChange={onSearch}
				/>
			</div>
			<Tooltip
				title={
					!hasEditPermission
						? 'You need editor or admin access to create funnels'
						: ''
				}
			>
				<Button
					variant="solid"
					color="primary"
					size="md"
					prefix={<Plus size={16} />}
					testId="traces-funnels-new-btn"
					onClick={onCreateFunnel}
					disabled={!hasEditPermission}
					disabledTooltip={undefined}
				>
					New funnel
				</Button>
			</Tooltip>
		</div>
	);
}

export default SearchBar;
