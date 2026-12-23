import { ReactNode, useEffect, useMemo, useState } from 'react';
import { SolidXCircle } from '@signozhq/icons';
import { Spinner } from '@signozhq/ui/spinner';
import { Button } from '@signozhq/ui/button';
import { Combobox, ComboboxItemKind } from '@signozhq/ui/combobox';
import useResourceAttribute, {
	isResourceEmpty,
} from 'hooks/useResourceAttribute';
import {
	convertMetricKeyToTrace,
	getEnvironmentTagKeys,
	getEnvironmentTagValues,
	getResourceDeploymentKeys,
} from 'hooks/useResourceAttribute/utils';
import { SelectOption } from 'types/common/select';
import { v4 as uuid } from 'uuid';

import QueryChip from './components/QueryChip';
import { QueryChipItem, SearchContainer } from './styles';

import './ResourceAttributesFilter.styles.scss';

function ResourceAttributesFilter({
	suffixIcon,
}: ResourceAttributesFilterProps): JSX.Element | null {
	const {
		queries,
		staging,
		handleClose,
		handleBlur,
		handleClearAll,
		handleFocus,
		handleChange,
		handleEnvironmentChange,
		selectedQuery,
		optionsData,
		loading,
	} = useResourceAttribute();

	const [environments, setEnvironments] = useState<
		SelectOption<string, string>[]
	>([]);

	const resourceDeploymentKey = getResourceDeploymentKeys();

	const [selectedEnvironments, setSelectedEnvironments] = useState<string[]>([]);

	const queriesExcludingEnvironment = useMemo(
		() => queries.filter((query) => query.tagKey !== resourceDeploymentKey),
		[queries, resourceDeploymentKey],
	);

	const isEmpty = useMemo(
		() => isResourceEmpty(queriesExcludingEnvironment, staging, selectedQuery),
		[queriesExcludingEnvironment, selectedQuery, staging],
	);
	useEffect(() => {
		const resourceDeploymentEnvironmentQuery = queries.filter(
			(query) => query.tagKey === resourceDeploymentKey,
		);

		if (resourceDeploymentEnvironmentQuery?.length > 0) {
			setSelectedEnvironments(resourceDeploymentEnvironmentQuery[0].tagValue);
		} else {
			setSelectedEnvironments([]);
		}
	}, [queries, resourceDeploymentKey]);

	useEffect(() => {
		getEnvironmentTagKeys().then((tagKeys) => {
			if (tagKeys && Array.isArray(tagKeys) && tagKeys.length > 0) {
				getEnvironmentTagValues().then((tagValues) => {
					setEnvironments(tagValues);
				});
			}
		});
	}, []);

	return (
		<div className="resourceAttributesFilter-container">
			<div className="environment-selector">
				<Combobox
					multiple
					items={environments.map(({ value, label }) => ({
						type: ComboboxItemKind.Item,
						value,
						label,
					}))}
					value={selectedEnvironments}
					placeholder="Select Environment/s"
					searchInputProps={{ placeholder: 'Search environments' }}
					noContent="No environments found"
					testId="resource-environment-filter"
					onChange={handleEnvironmentChange}
				/>
			</div>

			<div className="resource-attributes-selector">
				<SearchContainer>
					<div>
						{queriesExcludingEnvironment.map((query) => (
							<QueryChip key={query.id} queryData={query} onClose={handleClose} />
						))}
						{staging.map((query, idx) => (
							<QueryChipItem key={uuid()}>
								{idx === 0 ? convertMetricKeyToTrace(query) : query}
							</QueryChipItem>
						))}
					</div>
					<div
						className="resource-attributes-combobox"
						role="presentation"
						onClick={handleFocus}
					>
						<Combobox
							multiple
							items={optionsData.options.map(({ value, label }) => ({
								type: ComboboxItemKind.Item,
								value,
								label,
							}))}
							value={selectedQuery}
							placeholder={
								isEmpty ? '' : 'Search and Filter based on resource attributes.'
							}
							aria-label="Filter by resource attributes"
							searchInputProps={{ placeholder: 'Search' }}
							noContent={
								loading ? (
									<span>
										<Spinner size={14} role="status" aria-label="Loading" /> Loading...
									</span>
								) : (
									<span>
										No resource attributes available to filter. Please refer docs to send
										attributes.
									</span>
								)
							}
							testId="resource-attributes-filter"
							onChange={handleChange}
							onBlur={handleBlur}
						/>
					</div>
					{suffixIcon}

					{queries.length || staging.length || selectedQuery.length ? (
						<Button
							variant="ghost"
							color="secondary"
							size="md"
							onClick={handleClearAll}
							icon
							aria-label="Clear all filters"
						>
							<SolidXCircle size="lg" />
						</Button>
					) : null}
				</SearchContainer>
			</div>
		</div>
	);
}

interface ResourceAttributesFilterProps {
	suffixIcon?: ReactNode;
}

ResourceAttributesFilter.defaultProps = {
	suffixIcon: undefined,
};

export default ResourceAttributesFilter;
