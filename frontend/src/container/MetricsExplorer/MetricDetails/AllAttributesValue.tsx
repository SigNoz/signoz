import { useCallback, useMemo, useRef, useState } from 'react';
import { useCopyToClipboard } from 'react-use';
import { Button } from '@signozhq/ui/button';
import { Dropdown, type DropdownItemType } from '@signozhq/ui/dropdown';
import { Input } from '@signozhq/ui/input';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import { Check, Copy, Search, SquareArrowOutUpRight, X } from '@signozhq/icons';

import MetricDetailsErrorState from './MetricDetailsErrorState';
import { AllAttributesEmptyTextProps, AllAttributesValueProps } from './types';

const INITIAL_VISIBLE_COUNT = 5;
const COPY_FEEDBACK_DURATION_MS = 1500;

export function AllAttributesEmptyText({
	isErrorAttributes,
	refetchAttributes,
}: AllAttributesEmptyTextProps): JSX.Element {
	if (isErrorAttributes) {
		return (
			<div className="all-attributes-error-state">
				<MetricDetailsErrorState
					refetch={refetchAttributes}
					errorMessage="Something went wrong while fetching attributes"
				/>
			</div>
		);
	}
	return (
		<Typography
			variant="paragraph"
			size="base"
			weight="regular"
			color="inherit"
			as="span"
			textOverflow="wrap"
		>
			No attributes found
		</Typography>
	);
}

export function AllAttributesValue({
	filterKey,
	filterValue,
	goToMetricsExploreWithAppliedAttribute,
}: AllAttributesValueProps): JSX.Element {
	const [allValuesSearch, setAllValuesSearch] = useState('');
	const [copiedValue, setCopiedValue] = useState<string | null>(null);
	const [, copyToClipboard] = useCopyToClipboard();
	const copyTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

	const handleCopyWithFeedback = useCallback(
		(value: string): void => {
			copyToClipboard(value);
			setCopiedValue(value);
			clearTimeout(copyTimerRef.current);
			copyTimerRef.current = setTimeout(() => {
				setCopiedValue(null);
			}, COPY_FEEDBACK_DURATION_MS);
		},
		[copyToClipboard],
	);

	const getMenuItems = useCallback(
		(attribute: string): DropdownItemType[] => [
			{
				type: 'item',
				prefix: <SquareArrowOutUpRight size={14} />,
				label: 'Open in Metric Explorer',
				value: 'open-in-explorer',
				onClick: (): void =>
					goToMetricsExploreWithAppliedAttribute(filterKey, attribute),
			},
			{
				type: 'item',
				prefix: <Copy size={14} />,
				label: 'Copy Value',
				value: 'copy-value',
				onClick: (): void => handleCopyWithFeedback(attribute),
			},
		],
		[goToMetricsExploreWithAppliedAttribute, filterKey, handleCopyWithFeedback],
	);

	const allValuesHandle = usePopoverHandle((open): void => {
		if (!open) {
			setAllValuesSearch('');
			setCopiedValue(null);
		}
	});

	const filteredAllValues = useMemo(
		() =>
			allValuesSearch
				? filterValue.filter((v) =>
						v.toLowerCase().includes(allValuesSearch.toLowerCase()),
					)
				: filterValue,
		[filterValue, allValuesSearch],
	);

	const allValuesPopoverContent = (
		<div className="all-values-popover">
			<Input
				placeholder="Search values"
				prefix={<Search size={12} />}
				value={allValuesSearch}
				onChange={(e): void => setAllValuesSearch(e.target.value)}
				suffix={
					allValuesSearch ? (
						<Button
							variant="ghost"
							color="secondary"
							size="sm"
							icon
							aria-label="Clear search"
							onClick={(): void => setAllValuesSearch('')}
						>
							<X size={12} />
						</Button>
					) : undefined
				}
			/>
			<div className="all-values-list">
				{filteredAllValues.map((attribute) => {
					const isCopied = copiedValue === attribute;
					return (
						<div key={attribute} className="all-values-item">
							<Typography
								variant="code"
								size="small"
								weight="regular"
								color="inherit"
								as="p"
								minWidth={0}
								textOverflow="ellipsis"
							>
								{attribute}
							</Typography>
							<div className="all-values-item-actions">
								<Tooltip title={isCopied ? 'Copied!' : 'Copy value'}>
									<Button
										variant="ghost"
										color="secondary"
										size="sm"
										icon
										aria-label="Copy value"
										onClick={(): void => {
											handleCopyWithFeedback(attribute);
										}}
									>
										{isCopied ? (
											<Check size={12} color="var(--bg-forest-500)" />
										) : (
											<Copy size={12} />
										)}
									</Button>
								</Tooltip>
								<Tooltip title="Open in Metric Explorer">
									<Button
										variant="ghost"
										color="secondary"
										size="sm"
										icon
										aria-label="Open in Metric Explorer"
										onClick={(): void => {
											goToMetricsExploreWithAppliedAttribute(filterKey, attribute);
											allValuesHandle.close();
										}}
									>
										<SquareArrowOutUpRight size={12} />
									</Button>
								</Tooltip>
							</div>
						</div>
					);
				})}
				{filteredAllValues.length === 0 && (
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						display="inline-block"
						align="center"
						padding={4}
						textOverflow="wrap"
					>
						No values found
					</Typography>
				)}
			</div>
		</div>
	);

	return (
		<div className="all-attributes-value">
			{filterValue.slice(0, INITIAL_VISIBLE_COUNT).map((attribute) => {
				const isCopied = copiedValue === attribute;
				return (
					<div key={attribute} className="all-attributes-value-item">
						<Dropdown
							nativeButton
							items={getMenuItems(attribute)}
							side="top"
							align="center"
						>
							<Button variant="solid" color="secondary" size="sm" maxWidth="100%">
								<Typography
									variant="code"
									size="base"
									weight="regular"
									color="secondary"
									as="span"
									display="block"
									textOverflow="ellipsis"
								>
									{attribute}
								</Typography>
							</Button>
						</Dropdown>
						{isCopied && (
							<span className="copy-feedback">
								<Check size={12} />
							</span>
						)}
					</div>
				);
			})}
			{filterValue.length > INITIAL_VISIBLE_COUNT && (
				<Popover
					handle={allValuesHandle}
					nativeButton
					side="top"
					align="center"
					trigger={
						<Button variant="link" color="primary" size="sm">
							All values ({filterValue.length})
						</Button>
					}
				>
					{allValuesPopoverContent}
				</Popover>
			)}
		</div>
	);
}
