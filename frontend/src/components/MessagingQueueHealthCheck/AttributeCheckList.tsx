import { Typography } from '@signozhq/ui/typography';
import { ReactNode, useState } from 'react';
import {
	OctagonAlert,
	Bolt,
	Check,
	ChevronDown,
	ChevronRight,
} from '@signozhq/icons';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Spinner } from '@signozhq/ui/spinner';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { navigate } from 'lib/router/navigation';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import {
	KAFKA_SETUP_DOC_LINK,
	MessagingQueueHealthCheckService,
} from 'pages/MessagingQueues/MessagingQueuesUtils';
import { openInNewTab } from 'utils/navigation';

import { OnboardingCheck } from './onboardingStatusQuery';

import './MessagingQueueHealthCheck.styles.scss';

interface AttributeCheckListProps {
	visible: boolean;
	onClose: () => void;
	onboardingStatusResponses: {
		title: string;
		data: OnboardingCheck[];
		errorMsg?: string;
	}[];
	loading: boolean;
}

export enum AttributesFilters {
	ALL = 'all',
	SUCCESS = 'success',
	ERROR = 'error',
}

type TreeNode = {
	key: string;
	title: ReactNode;
	name: string;
	children?: TreeNode[];
};

function ErrorTitleAndKey({
	title,
	parentTitle,
	isCloudUserVal,
	errorMsg,
}: {
	title: string;
	parentTitle: string;
	isCloudUserVal: boolean;
	errorMsg?: string;
}): TreeNode {
	const handleRedirection = (): void => {
		let link = '';

		switch (parentTitle) {
			case 'Consumers':
				link = `${ROUTES.GET_STARTED_WITH_CLOUD}?${QueryParams.getStartedSource}=self-hosted-kafka&${QueryParams.getStartedSourceService}=${MessagingQueueHealthCheckService.Consumers}`;
				break;
			case 'Producers':
				link = `${ROUTES.GET_STARTED_WITH_CLOUD}?${QueryParams.getStartedSource}=self-hosted-kafka&${QueryParams.getStartedSourceService}=${MessagingQueueHealthCheckService.Producers}`;
				break;
			case 'Kafka':
				link = `${ROUTES.GET_STARTED_WITH_CLOUD}?${QueryParams.getStartedSource}=self-hosted-kafka&${QueryParams.getStartedSourceService}=${MessagingQueueHealthCheckService.Kafka}`;
				break;
			default:
				link = '';
		}

		if (isCloudUserVal && !!link) {
			navigate(link);
		} else {
			openInNewTab(KAFKA_SETUP_DOC_LINK);
		}
	};
	return {
		key: title,
		name: title,
		title: (
			<div className="attribute-error-title">
				<div className="tree-text">
					<Typography
						variant="code"
						size="small"
						weight="regular"
						color="inherit"
						as="p"
						textOverflow="ellipsis"
					>
						{title}
					</Typography>
				</div>
				<Tooltip title={errorMsg}>
					<div
						className="attribute-error-warning"
						onClick={(e): void => {
							e.preventDefault();
							handleRedirection();
						}}
					>
						<OctagonAlert size={14} />
						Fix
					</div>
				</Tooltip>
			</div>
		),
	};
}

function AttributeLabels({ title }: { title: ReactNode }): JSX.Element {
	return (
		<div className="attribute-label">
			<Bolt size={14} />
			{title}
		</div>
	);
}

function treeTitleAndKey({
	title,
	isLeaf,
}: {
	title: string;
	isLeaf?: boolean;
}): TreeNode {
	return {
		key: title,
		name: title,
		title: (
			<div className="attribute-success-title">
				<div className="tree-text">
					<Typography
						variant="code"
						size="small"
						weight="regular"
						color="inherit"
						as="p"
						textOverflow="ellipsis"
					>
						{title}
					</Typography>
				</div>
				{isLeaf && (
					<div className="success-attribute-icon">
						<Tooltip title="Success">
							<Check size={14} />
						</Tooltip>
					</div>
				)}
			</div>
		),
	};
}

function TreeItem({ node }: { node: TreeNode }): JSX.Element {
	const [expanded, setExpanded] = useState(false);
	const hasChildren = !!node.children?.length;

	return (
		<li
			role="treeitem"
			aria-expanded={hasChildren ? expanded : undefined}
			aria-selected={false}
		>
			<div className="attribute-tree-row">
				<span className="attribute-tree-switcher">
					{hasChildren && (
						<Button
							variant="ghost"
							color="secondary"
							size="sm"
							icon
							aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.name}`}
							onClick={(): void => setExpanded((prev) => !prev)}
						>
							{expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
						</Button>
					)}
				</span>
				{node.title}
			</div>
			{expanded && hasChildren && (
				<ul role="group">
					{node.children?.map((child) => (
						<TreeItem key={child.key} node={child} />
					))}
				</ul>
			)}
		</li>
	);
}

function generateTreeDataNodes(
	response: OnboardingCheck[],
	parentTitle: string,
	isCloudUserVal: boolean,
): TreeNode[] {
	return response.map((item) =>
		item.passed
			? treeTitleAndKey({ title: item.attribute, isLeaf: true })
			: ErrorTitleAndKey({
					title: item.attribute,
					errorMsg: item.errorMessage,
					parentTitle,
					isCloudUserVal,
				}),
	);
}

function AttributeCheckList({
	visible,
	onClose,
	onboardingStatusResponses,
	loading,
}: AttributeCheckListProps): JSX.Element {
	const [filter, setFilter] = useState<AttributesFilters>(AttributesFilters.ALL);
	const { isCloudUser: isCloudUserVal } = useGetTenantLicense();

	const treeData = onboardingStatusResponses.map((response) => {
		if (response.errorMsg) {
			return ErrorTitleAndKey({
				title: response.title,
				errorMsg: response.errorMsg,
				parentTitle: response.title,
				isCloudUserVal,
			});
		}
		let filteredData = response.data;

		if (filter === AttributesFilters.SUCCESS) {
			filteredData = response.data.filter((item) => item.passed);
		} else if (filter === AttributesFilters.ERROR) {
			filteredData = response.data.filter((item) => !item.passed);
		}

		return {
			...treeTitleAndKey({ title: response.title }),
			children: generateTreeDataNodes(
				filteredData,
				response.title,
				isCloudUserVal,
			),
		};
	});

	return (
		<Dialog
			title="Kafka Service Attributes"
			open={visible}
			onClose={onClose}
			testId="mq-health-check-modal"
		>
			{loading ? (
				<div className="attribute-check-list-loader">
					<Spinner size={32} role="status" aria-label="Loading" />
				</div>
			) : (
				<div className="attribute-check-list">
					<div className="attribute-select">
						<Select
							aria-label="Attribute filter"
							placeholder="Attributes"
							value={filter}
							width="100%"
							onChange={(value): void => {
								const next = Object.values(AttributesFilters).find(
									(option) => option === value,
								);
								setFilter(next ?? AttributesFilters.ALL);
							}}
							items={[
								{ value: AttributesFilters.ALL, label: 'Attributes: All' },
								{ value: AttributesFilters.SUCCESS, label: 'Attributes: Success' },
								{ value: AttributesFilters.ERROR, label: 'Attributes: Error' },
							].map(({ value, label }) => ({
								type: SelectItemKind.Item,
								value,
								label: <AttributeLabels title={label} />,
							}))}
						/>
					</div>
					<ul className="attribute-tree" role="tree" aria-label="Attributes">
						{treeData.map((node) => (
							<TreeItem key={`${filter}-${node.key}`} node={node} />
						))}
					</ul>
				</div>
			)}
		</Dialog>
	);
}

export default AttributeCheckList;
