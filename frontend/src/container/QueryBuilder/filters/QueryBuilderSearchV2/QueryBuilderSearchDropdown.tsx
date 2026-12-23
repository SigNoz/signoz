import { Typography } from '@signozhq/ui/typography';
import cx from 'classnames';
import {
	ArrowDown,
	ArrowUp,
	ChevronUp,
	Command,
	CornerDownLeft,
	Slash,
} from '@signozhq/icons';
import { TagFilter } from 'types/api/queryBuilder/queryBuilderData';
import { getUserOperatingSystem, UserOperatingSystem } from 'utils/getUserOS';

import ExampleQueriesRendererForLogs from './ExampleQueriesRendererForLogs';
import { convertExampleQueriesToOptions } from './utils';
import { ITag, Option } from './QueryBuilderSearchV2';

import './QueryBuilderSearchV2.styles.scss';

interface ICustomDropdownProps {
	menu: React.ReactNode;
	isListShortened: boolean;
	searchValue: string;
	tags: ITag[];
	options: Option[];
	exampleQueries: TagFilter[];
	onChange: (value: TagFilter) => void;
	currentFilterItem?: ITag;
	isLogsDataSource: boolean;
}

export default function QueryBuilderSearchDropdown(
	props: ICustomDropdownProps,
): React.ReactElement {
	const {
		menu,
		isListShortened,
		currentFilterItem,
		searchValue,
		tags,
		exampleQueries,
		options,
		onChange,
		isLogsDataSource,
	} = props;
	const userOs = getUserOperatingSystem();
	return (
		<div className="query-builder-search-popup">
			<div
				className={cx('content', {
					'shortened-list': isListShortened && isLogsDataSource,
				})}
			>
				{!currentFilterItem?.key ? (
					<div className="suggested-filters">
						<Typography
							variant="uppercase"
							size="small"
							weight="bold"
							color="secondary"
							as="span"
							textOverflow="wrap"
						>
							Suggested Filters
						</Typography>
					</div>
				) : !currentFilterItem?.op ? (
					<div className="operator-for">
						<Typography
							variant="uppercase"
							size="small"
							weight="bold"
							color="tertiary"
							as="span"
							textOverflow="wrap"
						>
							Operator for{' '}
						</Typography>
						<div className="operator-for-value">
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="p"
								textOverflow="wrap"
							>
								{currentFilterItem?.key?.key}
							</Typography>
						</div>
					</div>
				) : (
					<div className="value-for">
						<Typography
							variant="uppercase"
							size="small"
							weight="bold"
							color="tertiary"
							as="span"
							textOverflow="wrap"
						>
							Value(s) for{' '}
						</Typography>
						<div className="value-for-value">
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="p"
								textOverflow="wrap"
							>
								{currentFilterItem?.key?.key} {currentFilterItem?.op}
							</Typography>
						</div>
					</div>
				)}
				{menu}
				{!searchValue && tags.length === 0 && exampleQueries.length > 0 && (
					<div className="example-queries">
						<div className="heading"> Example Queries </div>
						<div className="query-container">
							{convertExampleQueriesToOptions(exampleQueries).map((query) => (
								<ExampleQueriesRendererForLogs
									key={query.label}
									label={query.label}
									value={query.value}
									handleAddTag={onChange}
								/>
							))}
						</div>
					</div>
				)}
			</div>

			<div className="keyboard-shortcuts">
				<section className="navigate">
					<ArrowDown size={10} className="icons" />
					<ArrowUp size={10} className="icons" />
					<span className="keyboard-text">to navigate</span>
				</section>
				<section className="update-query">
					<CornerDownLeft size={10} className="icons" />
					<span className="keyboard-text">to update query</span>
				</section>
				{!currentFilterItem?.key && options.length > 3 && (
					<section className="show-all-filter-items">
						{userOs === UserOperatingSystem.MACOS ? (
							<Command size={14} className="icons" />
						) : (
							<ChevronUp size={14} className="icons" />
						)}
						+
						<Slash size={14} className="icons" />
						<span className="keyboard-text">Show all filter items</span>
					</section>
				)}
			</div>
		</div>
	);
}

QueryBuilderSearchDropdown.defaultProps = {
	currentFilterItem: undefined,
};
