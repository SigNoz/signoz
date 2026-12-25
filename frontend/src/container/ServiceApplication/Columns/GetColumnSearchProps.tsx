import type { Key } from 'react';
import { AppLink } from 'lib/router/AppLink';
import { Info } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Popover } from '@signozhq/ui/popover';
import type { ResizeTableColumn } from 'components/ResizeTable';
import ROUTES from 'constants/routes';
import { routeConfig } from 'container/SideNav/config';
import { getQueryString } from 'container/SideNav/helper';
import { navigate } from 'lib/router/navigation';
import { ServicesList } from 'types/api/metrics/getService';

import { filterDropdown } from '../Filter/FilterDropdown';

import '../ServiceApplication.styles.scss';

const MAX_TOP_LEVEL_OPERATIONS = 2500;

const highTopLevelOperationsPopoverDesc = (metrics: string): JSX.Element => (
	<div className="popover-description">
		The service `{metrics}` has too many top level operations. It makes the
		dashboard slow to load.
	</div>
);

export const getColumnSearchProps = (
	dataIndex: keyof ServicesList,
	search: string,
): ResizeTableColumn<ServicesList> => ({
	filterDropdown,
	onFilter: (value: Key, record: ServicesList): boolean => {
		if (record[dataIndex]) {
			return (
				record[dataIndex]
					?.toString()
					.toLowerCase()
					.includes(value.toString().toLowerCase()) || false
			);
		}

		return false;
	},
	render: (metrics: string, record: ServicesList): JSX.Element => {
		const urlParams = new URLSearchParams(search);
		const avialableParams = routeConfig[ROUTES.SERVICE_METRICS];
		const queryString = getQueryString(avialableParams, urlParams);
		const topLevelOperations = record?.dataWarning?.topLevelOps || [];

		const handleShowTopLevelOperations = (): void => {
			navigate(
				`${ROUTES.APPLICATION}/${encodeURIComponent(metrics)}/top-level-operations`,
			);
		};

		const hasHighTopLevelOperations =
			topLevelOperations &&
			Array.isArray(topLevelOperations) &&
			topLevelOperations.length > MAX_TOP_LEVEL_OPERATIONS;

		return (
			<div
				className={`service-name-cell ${hasHighTopLevelOperations ? 'error' : ''} `}
			>
				{hasHighTopLevelOperations && (
					<Popover
						openOnHover
						side="right"
						align="center"
						nativeButton={false}
						trigger={
							<span>
								<Info size={14} />
							</span>
						}
					>
						<div className="service-high-top-level-operations">
							<strong>Too Many Top Level Operations</strong>
							{highTopLevelOperationsPopoverDesc(metrics)}
							<Button
								variant="solid"
								color="primary"
								size="sm"
								onClick={handleShowTopLevelOperations}
							>
								Show Top Level Operations
							</Button>
						</div>
					</Popover>
				)}

				<AppLink
					data-testid={`service-link-${metrics}`}
					to={`${ROUTES.APPLICATION}/${encodeURIComponent(
						metrics,
					)}?${queryString.join('')}`}
				>
					{metrics}
				</AppLink>
			</div>
		);
	},
});
