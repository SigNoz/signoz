import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Input } from '@signozhq/ui/input';
import { Button } from '@signozhq/ui/button';
import { Collapse } from '@signozhq/ui/collapse';
import { Select } from '@signozhq/ui/select';
import { Spinner } from '@signozhq/ui/spinner';
import logEvent from 'api/common/logEvent';
import {
	invalidateGetMetricMetadata,
	invalidateListMetrics,
	useUpdateMetricMetadata,
} from 'api/generated/services/metrics';
import {
	MetrictypesTemporalityDTO,
	MetrictypesTypeDTO,
	RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import { AxiosError } from 'axios';
import YAxisUnitSelector from 'components/YAxisUnitSelector';
import { YAxisSource } from 'components/YAxisUnitSelector/types';
import { getUniversalNameFromMetricUnit } from 'components/YAxisUnitSelector/utils';
import FieldRenderer from 'container/LogDetailedView/FieldRenderer';
import { useNotifications } from 'hooks/useNotifications';
import { PenLine, Save, X } from '@signozhq/icons';

import { MetricsExplorerEventKeys, MetricsExplorerEvents } from '../events';
import MetricTypeRendererV2 from '../Summary/MetricTypeViewRenderer';
import {
	METRIC_METADATA_KEYS,
	METRIC_METADATA_TEMPORALITY_OPTIONS,
	METRIC_METADATA_TYPE_OPTIONS,
	METRIC_METADATA_UPDATE_ERROR_MESSAGE,
} from './constants';
import MetricDetailsErrorState from './MetricDetailsErrorState';
import { MetadataProps, MetricMetadataFormState, TableFields } from './types';
import { transformUpdateMetricMetadataRequest } from './utils';

function Metadata({
	metricName,
	metadata,
	isErrorMetricMetadata,
	isLoadingMetricMetadata,
	refetchMetricMetadata,
}: MetadataProps): JSX.Element {
	const [isEditing, setIsEditing] = useState(false);

	const [metricMetadataState, setMetricMetadataState] =
		useState<MetricMetadataFormState>({
			type: MetrictypesTypeDTO.sum,
			description: '',
			temporality: MetrictypesTemporalityDTO.unspecified,
			unit: '',
			isMonotonic: false,
		});
	const { notifications } = useNotifications();
	const { mutate: updateMetricMetadata, isPending: isUpdatingMetricsMetadata } =
		useUpdateMetricMetadata();
	const queryClient = useQueryClient();

	// Initialize state from metadata api data
	useEffect(() => {
		if (metadata) {
			setMetricMetadataState({
				type: metadata.type,
				description: metadata.description,
				temporality: metadata.temporality,
				unit: metadata.unit,
				isMonotonic: metadata.isMonotonic,
			});
		}
	}, [metadata]);

	// Render un-editable field value
	const renderUneditableField = useCallback(
		(key: keyof MetricMetadataFormState, value: string) => {
			if (isErrorMetricMetadata) {
				return <FieldRenderer field="-" />;
			}
			if (key === TableFields.TYPE) {
				return <MetricTypeRendererV2 type={value as MetrictypesTypeDTO} />;
			}
			if (key === TableFields.IS_MONOTONIC) {
				return <FieldRenderer field={value ? 'Yes' : 'No'} />;
			}
			if (key === TableFields.Temporality) {
				const temporality = METRIC_METADATA_TEMPORALITY_OPTIONS.find(
					(option) => option.value === value,
				);
				return <FieldRenderer field={temporality?.label || '-'} />;
			}
			let fieldValue = value;
			if (key === TableFields.UNIT) {
				fieldValue = getUniversalNameFromMetricUnit(value);
			}
			return <FieldRenderer field={fieldValue || '-'} />;
		},
		[isErrorMetricMetadata],
	);

	const renderColumnValue = useCallback(
		(field: {
			value: string;
			key: keyof MetricMetadataFormState;
		}): JSX.Element => {
			if (!isEditing) {
				return renderUneditableField(field.key, field.value);
			}

			// Don't allow editing of unit if it's already set
			const metricUnitAlreadySet =
				field.key === TableFields.UNIT && Boolean(metadata?.unit);
			if (metricUnitAlreadySet) {
				return renderUneditableField(field.key, field.value);
			}

			// Monotonic is not editable
			if (field.key === TableFields.IS_MONOTONIC) {
				return renderUneditableField(field.key, field.value);
			}

			if (field.key === TableFields.TYPE) {
				return (
					<Select
						testId="metric-type-select"
						placeholder="Select type"
						width={200}
						items={METRIC_METADATA_TYPE_OPTIONS.map((option) => ({
							type: 'item',
							value: option.value,
							label: option.label,
						}))}
						value={metricMetadataState.type}
						onChange={(value): void => {
							const type = METRIC_METADATA_TYPE_OPTIONS.find(
								(option) => option.value === value,
							)?.value;
							if (type) {
								setMetricMetadataState((prev) => ({ ...prev, type }));
							}
						}}
					/>
				);
			}
			if (field.key === TableFields.UNIT) {
				return (
					<YAxisUnitSelector
						value={metricMetadataState.unit}
						onChange={(value): void => {
							setMetricMetadataState((prev) => ({ ...prev, unit: value ?? '' }));
						}}
						data-testid="unit-select"
						source={YAxisSource.EXPLORER}
					/>
				);
			}
			if (field.key === TableFields.Temporality) {
				const temporalityValue =
					metricMetadataState.temporality === MetrictypesTemporalityDTO.unspecified
						? undefined
						: metricMetadataState.temporality;
				return (
					<Select
						testId="temporality-select"
						placeholder="Select temporality"
						width={200}
						items={METRIC_METADATA_TEMPORALITY_OPTIONS.map((option) => ({
							type: 'item',
							value: option.value,
							label: option.label,
						}))}
						value={temporalityValue}
						onChange={(value): void => {
							const temporality = METRIC_METADATA_TEMPORALITY_OPTIONS.find(
								(option) => option.value === value,
							)?.value;
							if (temporality) {
								setMetricMetadataState((prev) => ({ ...prev, temporality }));
							}
						}}
					/>
				);
			}
			if (field.key === TableFields.DESCRIPTION) {
				return (
					<Input
						testId="description-input"
						name={field.key}
						defaultValue={metricMetadataState.description}
						onChange={(e): void => {
							setMetricMetadataState((prev) => ({
								...prev,
								[field.key]: e.target.value,
							}));
						}}
					/>
				);
			}
			return <FieldRenderer field="-" />;
		},
		[isEditing, metadata?.unit, metricMetadataState, renderUneditableField],
	);

	const handleSave = useCallback(() => {
		updateMetricMetadata(
			{
				data: transformUpdateMetricMetadataRequest(metricName, metricMetadataState),
			},
			{
				onSuccess: (): void => {
					logEvent(MetricsExplorerEvents.MetricMetadataUpdated, {
						[MetricsExplorerEventKeys.MetricName]: metricName,
						[MetricsExplorerEventKeys.Tab]: 'summary',
						[MetricsExplorerEventKeys.Modal]: 'metric-details',
					});
					notifications.success({
						message: 'Metadata updated successfully',
					});
					setIsEditing(false);
					invalidateListMetrics(queryClient);
					invalidateGetMetricMetadata(queryClient, {
						metricName,
					});
				},
				onError: (error): void => {
					const errorMessage = (error as AxiosError<RenderErrorResponseDTO>).response
						?.data.error?.message;
					notifications.error({
						message: errorMessage || METRIC_METADATA_UPDATE_ERROR_MESSAGE,
					});
				},
			},
		);
	}, [
		updateMetricMetadata,
		metricName,
		metricMetadataState,
		notifications,
		queryClient,
	]);

	const cancelEdit = useCallback((): void => {
		if (metadata) {
			setMetricMetadataState({
				type: metadata.type,
				description: metadata.description,
				unit: metadata.unit,
				temporality: metadata.temporality,
				isMonotonic: metadata.isMonotonic,
			});
		}
		setIsEditing(false);
	}, [metadata]);

	const actionButton = useMemo(() => {
		if (isEditing) {
			return (
				<div className="action-menu">
					<Button
						variant="ghost"
						color="secondary"
						size="sm"
						prefix={<X size={14} />}
						onClick={cancelEdit}
						disabled={isUpdatingMetricsMetadata}
						disabledTooltip={undefined}
						testId="metadata-cancel-button"
					>
						Cancel
					</Button>
					<Button
						variant="ghost"
						color="secondary"
						size="sm"
						prefix={<Save size={14} />}
						onClick={handleSave}
						disabled={isUpdatingMetricsMetadata}
						disabledTooltip={undefined}
						testId="metadata-save-button"
					>
						Save
					</Button>
				</div>
			);
		}
		if (isErrorMetricMetadata) {
			return null;
		}
		return (
			<div className="action-menu">
				<Button
					variant="ghost"
					color="secondary"
					size="sm"
					prefix={<PenLine size={14} />}
					onClick={(): void => setIsEditing(true)}
					disabled={isUpdatingMetricsMetadata || isLoadingMetricMetadata}
					disabledTooltip={undefined}
					testId="metadata-edit-button"
				>
					Edit
				</Button>
			</div>
		);
	}, [
		isEditing,
		isErrorMetricMetadata,
		isUpdatingMetricsMetadata,
		isLoadingMetricMetadata,
		cancelEdit,
		handleSave,
	]);

	const renderContent = (): JSX.Element => {
		if (isLoadingMetricMetadata) {
			return (
				<div className="metrics-accordion-loading-state">
					<output aria-label="Loading">
						<Spinner size={14} />
					</output>
				</div>
			);
		}
		if (isErrorMetricMetadata) {
			return (
				<div className="metric-metadata-error-state">
					<MetricDetailsErrorState
						refetch={refetchMetricMetadata}
						errorMessage="Something went wrong while fetching metric metadata"
					/>
				</div>
			);
		}
		return (
			<table
				className="metrics-accordion-table metrics-metadata-container"
				data-testid="metric-metadata-table"
			>
				<tbody>
					{Object.entries(metadata ?? {}).map(([key, value]) => (
						<tr key={key} data-row-key={key}>
							<td className="metric-metadata-key">
								<FieldRenderer
									field={
										METRIC_METADATA_KEYS[key as keyof typeof METRIC_METADATA_KEYS] || ''
									}
								/>
							</td>
							<td className="metric-metadata-value">
								{renderColumnValue({
									value: value ? String(value) : '',
									key: key as keyof MetricMetadataFormState,
								})}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		);
	};

	return (
		<div className="metrics-accordion metrics-metadata-accordion">
			<Collapse
				variant="outlined"
				size="sm"
				noContentPadding
				defaultExpanded
				title="Metadata"
				headerSuffix={actionButton}
			>
				{renderContent()}
			</Collapse>
		</div>
	);
}

export default Metadata;
