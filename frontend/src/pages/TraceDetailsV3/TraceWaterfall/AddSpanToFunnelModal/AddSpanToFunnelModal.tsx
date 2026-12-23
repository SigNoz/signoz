import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Spinner } from '@signozhq/ui/spinner';
import cx from 'classnames';
import OverlayScrollbar from 'components/OverlayScrollbar/OverlayScrollbar';
import SignozModal from 'components/SignozModal/SignozModal';
import {
	useFunnelDetails,
	useFunnelsList,
} from 'hooks/TracesFunnels/useFunnels';
import { isEqual } from 'lodash-es';
import { ArrowLeft, Check, Plus, Search } from '@signozhq/icons';
import FunnelConfiguration from 'pages/TracesFunnelDetails/components/FunnelConfiguration/FunnelConfiguration';
import { TracesFunnelsContentRenderer } from 'pages/TracesFunnels';
import CreateFunnel from 'pages/TracesFunnels/components/CreateFunnel/CreateFunnel';
import { FunnelListItem } from 'pages/TracesFunnels/components/FunnelsList/FunnelsList';
import {
	FunnelProvider,
	useFunnelContext,
} from 'pages/TracesFunnels/FunnelContext';
import { filterFunnelsByQuery } from 'pages/TracesFunnels/utils';
import { SpanV3 } from 'types/api/trace/getTraceV3';
import { FunnelData } from 'types/api/traceFunnels';

import styles from './AddSpanToFunnelModal.module.scss';

enum ModalView {
	LIST = 'list',
	DETAILS = 'details',
}

function FunnelDetailsView({
	funnel,
	span,
	triggerAutoSave,
	showNotifications,
	onChangesDetected,
	triggerDiscard,
}: {
	funnel: FunnelData;
	span: SpanV3;
	triggerAutoSave: boolean;
	showNotifications: boolean;
	onChangesDetected: (hasChanges: boolean) => void;
	triggerDiscard: boolean;
}): JSX.Element {
	const { handleRestoreSteps, steps } = useFunnelContext();

	// Track changes between current steps and original steps
	useEffect(() => {
		const hasChanges = !isEqual(steps, funnel.steps);
		if (onChangesDetected) {
			onChangesDetected(hasChanges);
		}
	}, [steps, funnel.steps, onChangesDetected]);

	// Handle discard when triggered from parent
	useEffect(() => {
		if (triggerDiscard && funnel.steps) {
			handleRestoreSteps(funnel.steps);
		}
	}, [triggerDiscard, funnel.steps, handleRestoreSteps]);

	return (
		<div className={styles.detailsView}>
			<FunnelListItem
				funnel={funnel}
				shouldRedirectToTracesListOnDeleteSuccess={false}
				isSpanDetailsPage
			/>
			<FunnelConfiguration
				funnel={funnel}
				isTraceDetailsPage
				span={span}
				triggerAutoSave={triggerAutoSave}
				showNotifications={showNotifications}
			/>
		</div>
	);
}

interface AddSpanToFunnelModalProps {
	isOpen: boolean;
	onClose: () => void;
	span: SpanV3;
}

function AddSpanToFunnelModal({
	isOpen,
	onClose,
	span,
}: AddSpanToFunnelModalProps): JSX.Element {
	const [activeView, setActiveView] = useState<ModalView>(ModalView.LIST);
	const [searchQuery, setSearchQuery] = useState<string>('');
	const [selectedFunnelId, setSelectedFunnelId] = useState<string | undefined>(
		undefined,
	);
	const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
	const [triggerSave, setTriggerSave] = useState<boolean>(false);
	const [isUnsavedChanges, setIsUnsavedChanges] = useState<boolean>(false);
	const [triggerDiscard, setTriggerDiscard] = useState<boolean>(false);
	const [isCreatedFromSpan, setIsCreatedFromSpan] = useState<boolean>(false);

	const handleSearch = (e: ChangeEvent<HTMLInputElement>): void => {
		setSearchQuery(e.target.value);
	};

	const { data, isLoading, isError, isFetching } = useFunnelsList();

	const filteredData = useMemo(
		() =>
			filterFunnelsByQuery(data?.payload || [], searchQuery).sort(
				(a, b) =>
					new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
			),
		[data?.payload, searchQuery],
	);

	const {
		data: funnelDetails,
		isLoading: isFunnelDetailsLoading,
		isFetching: isFunnelDetailsFetching,
	} = useFunnelDetails({
		funnelId: selectedFunnelId,
	});

	const isLoadingDetails = isFunnelDetailsLoading || isFunnelDetailsFetching;

	const handleFunnelClick = (funnel: FunnelData): void => {
		setSelectedFunnelId(funnel.funnel_id);
		setActiveView(ModalView.DETAILS);
		setIsCreatedFromSpan(false);
	};

	const handleBack = (): void => {
		setActiveView(ModalView.LIST);
		setSelectedFunnelId(undefined);
		setIsUnsavedChanges(false);
		setTriggerSave(false);
		setIsCreatedFromSpan(false);
	};

	const handleCreateNewClick = (): void => {
		setIsCreateModalOpen(true);
	};

	const handleSaveFunnel = (): void => {
		setTriggerSave(true);
		// Reset trigger after a brief moment to allow the save to be processed
		setTimeout(() => {
			setTriggerSave(false);
			onClose();
		}, 100);
	};

	const handleDiscard = (): void => {
		setTriggerDiscard(true);
		// Reset trigger after a brief moment
		setTimeout(() => {
			setTriggerDiscard(false);
			onClose();
		}, 100);
	};

	const renderListView = (): JSX.Element => (
		<div className={styles.root}>
			{!!filteredData?.length && (
				<div className={styles.search}>
					<div className={styles.searchInput}>
						<Input
							placeholder="Search by name, description, or tags..."
							prefix={<Search size={12} />}
							value={searchQuery}
							onChange={handleSearch}
						/>
					</div>
				</div>
			)}
			<div className={styles.list}>
				<OverlayScrollbar>
					<TracesFunnelsContentRenderer
						isError={isError}
						isLoading={isLoading || isFetching}
						data={filteredData || []}
						onCreateFunnel={handleCreateNewClick}
						onFunnelClick={(funnel: FunnelData): void => handleFunnelClick(funnel)}
						shouldRedirectToTracesListOnDeleteSuccess={false}
					/>
				</OverlayScrollbar>
			</div>
			<CreateFunnel
				isOpen={isCreateModalOpen}
				onClose={(funnelId): void => {
					if (funnelId) {
						setSelectedFunnelId(funnelId);
						setActiveView(ModalView.DETAILS);
						setIsCreatedFromSpan(true);
					}
					setIsCreateModalOpen(false);
				}}
				redirectToDetails={false}
			/>
		</div>
	);

	const renderDetailsView = ({ span }: { span: SpanV3 }): JSX.Element => (
		<div className={cx(styles.root, styles.isDetails)}>
			<div className={styles.back}>
				<Button
					size="md"
					variant="ghost"
					color="secondary"
					onClick={handleBack}
					prefix={<ArrowLeft size={14} />}
				>
					All funnels
				</Button>
			</div>
			<div className="traces-funnel-details">
				<div className="traces-funnel-details__steps-config">
					<div
						className={cx(styles.loading, {
							[styles.isLoading]: isLoadingDetails,
						})}
						aria-busy={isLoadingDetails}
					>
						{isLoadingDetails && (
							<div className={styles.loadingSpinner}>
								<Spinner size={14} />
							</div>
						)}
						{selectedFunnelId && funnelDetails?.payload && (
							<FunnelProvider
								funnelId={selectedFunnelId}
								hasSingleStep={isCreatedFromSpan}
							>
								<FunnelDetailsView
									funnel={funnelDetails.payload}
									span={span}
									triggerAutoSave={triggerSave}
									showNotifications
									onChangesDetected={setIsUnsavedChanges}
									triggerDiscard={triggerDiscard}
								/>
							</FunnelProvider>
						)}
					</div>
				</div>
			</div>
		</div>
	);

	return (
		<SignozModal
			open={isOpen}
			onCancel={onClose}
			width={570}
			title="Add span to funnel"
			footer={
				activeView === ModalView.DETAILS
					? [
							<Button
								disabledTooltip="No changes to discard"
								size="md"
								variant="outlined"
								color="secondary"
								key="discard"
								onClick={handleDiscard}
								disabled={!isUnsavedChanges}
							>
								Discard
							</Button>,
							<Button
								disabledTooltip="No changes to save"
								size="md"
								key="save"
								testId="add-span-save-btn"
								variant="solid"
								color="primary"
								width="135px"
								onClick={handleSaveFunnel}
								disabled={!isUnsavedChanges}
								prefix={<Check size={14} />}
							>
								Save Funnel
							</Button>,
						]
					: [
							<Button
								size="md"
								key="create"
								variant="outlined"
								color="secondary"
								onClick={handleCreateNewClick}
								prefix={<Plus size={14} />}
							>
								Create new funnel
							</Button>,
						]
			}
		>
			{activeView === ModalView.LIST
				? renderListView()
				: renderDetailsView({ span })}
		</SignozModal>
	);
}

export default AddSpanToFunnelModal;
