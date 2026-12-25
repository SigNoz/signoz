import React, {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { CircleAlert, Plus } from '@signozhq/icons';
import { Card, Form, Modal, Table, Button } from 'antd';
import { Typography } from '@signozhq/ui/typography';
import type { ExpandableConfig } from 'antd/es/table/interface';
import logEvent from 'api/common/logEvent';
import savePipeline from 'api/pipeline/post';
import SortableTable from 'components/DraggableTableRow/SortableTable';
import { useNotifications } from 'hooks/useNotifications';
import { isEqual, isUndefined } from 'lodash-es';
import cloneDeep from 'lodash-es/cloneDeep';
import { useErrorModal } from 'providers/ErrorModalProvider';
import APIError from 'types/api/error';
import {
	ActionMode,
	ActionType,
	Pipeline,
	PipelineData,
	ProcessorData,
} from 'types/api/pipeline/def';
import { v4 } from 'uuid';

import { tableComponents } from '../config';
import PipelinesSearchSection from '../Layouts/Pipeline/PipelinesSearchSection';
import AddNewPipeline from './AddNewPipeline';
import AddNewProcessor from './AddNewProcessor';
import { pipelineColumns } from './config';
import ModeAndConfiguration from './ModeAndConfiguration';
import PipelineExpanView from './PipelineExpandView';
import SaveConfigButton from './SaveConfigButton';
import DragAction from './TableComponents/DragAction';
import PipelineActions from './TableComponents/PipelineActions';
import PreviewAction from './TableComponents/PipelineActions/components/PreviewAction';
import TableExpandIcon from './TableComponents/TableExpandIcon';
import {
	getDataOnSearch,
	getEditedDataSource,
	getElementFromArray,
	getRecordIndex,
	getTableColumn,
	mapTagFilterToCanonicalOperators,
	mapTagFilterToDeprecatedOperators,
	getUpdatedRow,
} from './utils';

import './styles.scss';
import listStyles from 'container/PipelinePage/PipelineListsView/PipelineListsView.module.scss';

function PipelinesListEmptyState(): JSX.Element {
	const { t } = useTranslation(['pipeline']);
	return (
		<div
			className="logs-pipelines-empty-state-centered-container"
			data-testid="pipelines-empty-state"
		>
			<Card size="small">
				<div className="logs-pipelines-empty-state-centered-container">
					<iframe
						className="logs-pipelines-empty-state-video-iframe"
						sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
						src="https://www.youtube.com/embed/OneENGNmLd0"
						frameBorder="0"
						allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
						allowFullScreen
						title={t('learn_more')}
					/>
					<div>
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							{t('learn_more')}&nbsp;
							<a
								href="https://signoz.io/docs/logs-pipelines/introduction/?utm_source=product&utm_medium=pipelines-tab"
								target="_blank"
								rel="noopener noreferrer"
							>
								here
							</a>
						</Typography>
					</div>
				</div>
			</Card>
		</div>
	);
}

function PipelineListsView({
	isActionType,
	setActionType,
	isActionMode,
	setActionMode,
	pipelineData,
	refetchPipelineLists,
}: PipelineListsViewProps): JSX.Element {
	const { showErrorModal } = useErrorModal();
	const [pipelineForm] = Form.useForm<PipelineData>();
	const { t } = useTranslation(['pipeline', 'common']);
	const [modal, contextHolder] = Modal.useModal();
	const { notifications } = useNotifications();
	const [pipelineSearchValue, setPipelineSearchValue] = useState<string>('');
	const [prevPipelineData, setPrevPipelineData] = useState<Array<PipelineData>>(
		cloneDeep(pipelineData?.pipelines || []).map((p) => ({
			...p,
			filter: mapTagFilterToCanonicalOperators(p.filter),
		})),
	);
	const [currPipelineData, setCurrPipelineData] = useState<Array<PipelineData>>(
		cloneDeep(pipelineData?.pipelines || []).map((p) => ({
			...p,
			filter: mapTagFilterToCanonicalOperators(p.filter),
		})),
	);

	const [expandedPipelineId, setExpandedPipelineId] = useState<
		string | undefined
	>(undefined);
	const expandedPipelineData = useCallback(
		() => currPipelineData?.find((p) => p.id === expandedPipelineId),
		[currPipelineData, expandedPipelineId],
	);
	const setExpandedPipelineData = useCallback(
		(newData: PipelineData): void => {
			if (expandedPipelineId) {
				const pipelineIdx = currPipelineData?.findIndex(
					(p) => p.id === expandedPipelineId,
				);
				if (pipelineIdx >= 0) {
					const newPipelineData = [...currPipelineData];
					newPipelineData[pipelineIdx] = newData;
					setCurrPipelineData(newPipelineData);
				}
			}
		},
		[expandedPipelineId, currPipelineData],
	);

	const [selectedProcessorData, setSelectedProcessorData] =
		useState<ProcessorData>();

	const [selectedPipelineData, setSelectedPipelineData] =
		useState<PipelineData>();

	const [expandedRowKeys, setExpandedRowKeys] = useState<Array<string>>();
	const [showSaveButton, setShowSaveButton] = useState<string>();
	const isEditingActionMode = isActionMode === ActionMode.Editing;

	const visibleCurrPipelines = useMemo((): Array<PipelineData> => {
		if (pipelineSearchValue === '') {
			return currPipelineData;
		}
		return currPipelineData.filter((data) =>
			getDataOnSearch(data as never, pipelineSearchValue),
		);
	}, [currPipelineData, pipelineSearchValue]);

	const handleAlert = useCallback(
		({
			title,
			descrition,
			buttontext,
			onCancel,
			onOk,
			className,
		}: AlertMessage) => {
			modal.confirm({
				title: <h1 className={listStyles.alertModalTitle}>{title}</h1>,
				icon: <CircleAlert size="xl" className="modal-icon-container" />,
				content: <div className={listStyles.alertContent}>{descrition}</div>,
				okText: (
					<span className={`${className}-ok-text`} data-testid="pipeline-alert-ok">
						{buttontext}
					</span>
				),
				cancelText: <span>{t('cancel')}</span>,
				onOk,
				className,
				onCancel,
			});
		},
		[modal, t],
	);

	const pipelineEditAction = useCallback(
		(record: PipelineData) => (): void => {
			setActionType(ActionType.EditPipeline);
			setSelectedPipelineData(record);
			pipelineForm.setFieldsValue({
				...record,
				filter: mapTagFilterToCanonicalOperators(record.filter),
			});
		},
		[setActionType, pipelineForm],
	);

	const pipelineDeleteHandler = useCallback(
		(record: PipelineData) => (): void => {
			setShowSaveButton(ActionMode.Editing);
			const filteredData = getElementFromArray(currPipelineData, record, 'id');
			filteredData.forEach((item, index) => {
				const obj = item;
				obj.orderId = index + 1;
			});
			setCurrPipelineData(filteredData);
		},
		[currPipelineData],
	);

	const pipelineDeleteAction = useCallback(
		(record: PipelineData) => (): void => {
			handleAlert({
				title: `${t('delete_pipeline')} : ${record.name}?`,
				descrition: t('delete_pipeline_description'),
				buttontext: t('delete'),
				onOk: pipelineDeleteHandler(record),
				className: 'delete-pipeline',
			});
		},
		[handleAlert, pipelineDeleteHandler, t],
	);

	const processorEditAction = useCallback(
		(record: ProcessorData) => (): void => {
			setActionType(ActionType.EditProcessor);
			setSelectedProcessorData(record);
		},
		[setActionType],
	);

	const onSwitchPipelineChange = useCallback(
		(checked: boolean, record: PipelineData): void => {
			setShowSaveButton(ActionMode.Editing);
			const findRecordIndex = getRecordIndex(currPipelineData, record, 'id');
			const updateSwitch = {
				...currPipelineData[findRecordIndex],
				enabled: checked,
			};
			const editedPipelineData = getEditedDataSource(
				currPipelineData,
				record,
				'id',
				updateSwitch,
			);
			setCurrPipelineData(editedPipelineData);
		},
		[currPipelineData],
	);

	const columns = useMemo(() => {
		const fieldColumns = getTableColumn(pipelineColumns);
		if (isEditingActionMode) {
			fieldColumns.push(
				{
					title: 'Actions',
					dataIndex: 'smartAction',
					key: 'smartAction',
					align: 'center',
					render: (_value, record): JSX.Element => (
						<PipelineActions
							pipeline={record}
							editAction={pipelineEditAction(record)}
							deleteAction={pipelineDeleteAction(record)}
						/>
					),
				},
				{
					title: '',
					dataIndex: 'enabled',
					key: 'enabled',
					render: (value, record) => (
						<DragAction
							isEnabled={value}
							onChange={(checked: boolean): void =>
								onSwitchPipelineChange(checked, record)
							}
						/>
					),
				},
			);
		} else {
			fieldColumns.push({
				title: 'Actions',
				dataIndex: 'smartAction',
				key: 'smartAction',
				align: 'center',
				render: (_value, record): JSX.Element => (
					<PreviewAction pipeline={record} />
				),
			});
		}
		return fieldColumns;
	}, [
		isEditingActionMode,
		pipelineEditAction,
		pipelineDeleteAction,
		onSwitchPipelineChange,
	]);

	const updatePipelineSequence = useCallback(
		(updatedRow: PipelineData[]) => (): void => {
			setShowSaveButton(ActionMode.Editing);
			setCurrPipelineData(updatedRow);
		},
		[],
	);

	const onCancelPipelineSequence = useCallback(
		(rawData: PipelineData[]) => (): void => {
			setCurrPipelineData(rawData);
		},
		[],
	);

	const movePipelineRow = useCallback(
		(dragIndex: number, hoverIndex: number) => {
			if (currPipelineData && isEditingActionMode) {
				const rawData = currPipelineData;

				const updatedRows = getUpdatedRow(
					currPipelineData,
					visibleCurrPipelines[dragIndex].orderId - 1,
					visibleCurrPipelines[hoverIndex].orderId - 1,
				);

				updatedRows.forEach((item, index) => {
					const obj = item;
					obj.orderId = index + 1;
				});
				handleAlert({
					title: t('reorder_pipeline'),
					descrition: t('reorder_pipeline_description'),
					buttontext: t('reorder'),
					onOk: updatePipelineSequence(updatedRows),
					onCancel: onCancelPipelineSequence(rawData),
				});
			}
		},
		[
			currPipelineData,
			isEditingActionMode,
			visibleCurrPipelines,
			handleAlert,
			t,
			updatePipelineSequence,
			onCancelPipelineSequence,
		],
	);

	const expandedRowView = useCallback(
		(): JSX.Element => (
			<PipelineExpanView
				handleAlert={handleAlert}
				isActionMode={isActionMode}
				setActionType={setActionType}
				processorEditAction={processorEditAction}
				setShowSaveButton={setShowSaveButton}
				expandedPipelineData={expandedPipelineData()}
				setExpandedPipelineData={setExpandedPipelineData}
				prevPipelineData={prevPipelineData}
			/>
		),
		[
			handleAlert,
			processorEditAction,
			isActionMode,
			expandedPipelineData,
			setActionType,
			prevPipelineData,
			setExpandedPipelineData,
		],
	);

	const onExpand = useCallback(
		(expanded: boolean, record: PipelineData): void => {
			const keys = [];
			if (expanded && record.id) {
				keys.push(record?.id);
			}
			setExpandedRowKeys(keys);
			setExpandedPipelineId(record.id);
		},
		[],
	);

	const getExpandIcon = (
		expanded: boolean,
		onExpand: (record: PipelineData, e: React.MouseEvent<HTMLElement>) => void,
		record: PipelineData,
	): JSX.Element => (
		<TableExpandIcon expanded={expanded} onExpand={onExpand} record={record} />
	);

	const addNewPipelineHandler = useCallback((): void => {
		setActionType(ActionType.AddPipeline);
		pipelineForm.resetFields();

		logEvent('Logs: Pipelines: Clicked Add New Pipeline', {
			source: 'signoz-ui',
		});
	}, [setActionType, pipelineForm]);

	const footer = useCallback((): JSX.Element | undefined => {
		if (isEditingActionMode) {
			return (
				<Button
					className={listStyles.footerButton}
					type="link"
					onClick={addNewPipelineHandler}
					icon={<Plus size="lg" />}
				>
					{t('add_new_pipeline')}
				</Button>
			);
		}
		return undefined;
	}, [isEditingActionMode, addNewPipelineHandler, t]);

	const getModifiedJsonFlatteningConfigs = useCallback(
		() =>
			currPipelineData.flatMap((pipeline) => {
				const prevPipeline = prevPipelineData.find((p) => p.name === pipeline.name);

				return (pipeline.config || [])
					.filter((processor) => {
						const prevProcessor = prevPipeline?.config?.find(
							(p) => p.name === processor.name,
						);
						return (
							processor.type === 'json_parser' &&
							(!prevProcessor ||
								prevProcessor.enable_flattening !== processor.enable_flattening ||
								prevProcessor.enable_paths !== processor.enable_paths ||
								prevProcessor.path_prefix !== processor.path_prefix ||
								!isEqual(prevProcessor.mapping, processor.mapping))
						);
					})
					.map((processor) => ({
						enableFlattening: !!processor.enable_flattening,
						enablePaths: !!processor.enable_paths,
						pathPrefix: processor.path_prefix || '',
						mapping: processor.mapping || {},
					}));
			}),
		[currPipelineData, prevPipelineData],
	);

	const onSaveConfigurationHandler = useCallback(async () => {
		const modifiedPipelineData = currPipelineData.map((item: PipelineData) => {
			const pipelineData = { ...item };
			delete pipelineData?.id;
			pipelineData.filter = mapTagFilterToDeprecatedOperators(pipelineData.filter);
			return pipelineData;
		});
		try {
			const response = await savePipeline({
				data: { pipelines: modifiedPipelineData },
			});
			refetchPipelineLists();
			setActionMode(ActionMode.Viewing);
			setShowSaveButton(undefined);

			const pipelinesInDB = response.data?.pipelines || [];
			const canonicalPipelinesInDB = pipelinesInDB.map((p) => ({
				...p,
				filter: mapTagFilterToCanonicalOperators(p.filter),
			}));
			setCurrPipelineData(canonicalPipelinesInDB);
			setPrevPipelineData(canonicalPipelinesInDB);

			// Log modified JSON flattening configurations
			const modifiedConfigs = getModifiedJsonFlatteningConfigs();
			if (modifiedConfigs.length > 0) {
				logEvent('Logs pipeline: Saved JSON Flattening Configuration', {
					count: modifiedConfigs.length,
					configurations: modifiedConfigs,
				});
			}

			logEvent('Logs: Pipelines: Saved Pipelines', {
				count: pipelinesInDB.length,
				enabled: pipelinesInDB.filter((p) => p.enabled).length,
				source: 'signoz-ui',
			});
		} catch (error) {
			modifiedPipelineData.forEach((item: PipelineData) => {
				const pipelineData = item;
				pipelineData.id = v4();
				return pipelineData;
			});
			setActionMode(ActionMode.Editing);
			setShowSaveButton(ActionMode.Editing);
			showErrorModal(error as APIError);
			setCurrPipelineData(modifiedPipelineData);
			setPrevPipelineData(modifiedPipelineData);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		currPipelineData,
		notifications,
		refetchPipelineLists,
		setActionMode,
		t,
		getModifiedJsonFlatteningConfigs,
	]);

	const onCancelConfigurationHandler = useCallback((): void => {
		setActionMode(ActionMode.Viewing);
		setShowSaveButton(undefined);
		prevPipelineData.forEach((item, index) => {
			const obj = item;
			obj.orderId = index + 1;
			if (obj.config) {
				obj.config?.forEach((configItem, index) => {
					const config = configItem;
					config.orderId = index + 1;
				});
				for (let i = 0; i < obj.config.length - 1; i += 1) {
					obj.config[i].output = obj.config[i + 1].id;
				}
			}
		});
		setCurrPipelineData(prevPipelineData);
		setExpandedRowKeys([]);
	}, [prevPipelineData, setActionMode]);

	const onRowHandler = (): React.HTMLAttributes<unknown> =>
		({ 'data-testid': 'pipeline-row' }) as React.HTMLAttributes<unknown>;

	const rowKeys = useMemo(
		() => visibleCurrPipelines.map((pipeline) => String(pipeline.id)),
		[visibleCurrPipelines],
	);

	const expandableConfig: ExpandableConfig<PipelineData> = {
		expandedRowKeys,
		onExpand,
		expandIcon: ({ expanded, onExpand, record }: ExpandRowConfig) =>
			getExpandIcon(expanded, onExpand, record),
	};

	const logEventCalledRef = useRef(false);
	useEffect(() => {
		if (!logEventCalledRef.current && !isUndefined(currPipelineData)) {
			logEvent('Logs Pipelines: List page visited', {
				number: currPipelineData?.length,
			});
			logEventCalledRef.current = true;
		}
	}, [currPipelineData]);

	return (
		<>
			{contextHolder}
			<AddNewPipeline
				form={pipelineForm}
				isActionType={isActionType}
				setActionType={setActionType}
				selectedPipelineData={selectedPipelineData}
				setShowSaveButton={setShowSaveButton}
				setCurrPipelineData={setCurrPipelineData}
				currPipelineData={currPipelineData}
			/>
			<AddNewProcessor
				isActionType={isActionType}
				setActionType={setActionType}
				selectedProcessorData={selectedProcessorData}
				setShowSaveButton={setShowSaveButton}
				expandedPipelineData={expandedPipelineData()}
				setExpandedPipelineData={setExpandedPipelineData}
			/>
			{prevPipelineData?.length > 0 || currPipelineData?.length > 0 ? (
				<>
					<PipelinesSearchSection setPipelineSearchValue={setPipelineSearchValue} />
					<div className={listStyles.listContainer}>
						<ModeAndConfiguration
							isActionMode={isActionMode}
							version={pipelineData?.version}
						/>
						<SortableTable
							rowKeys={rowKeys}
							disabled={!isEditingActionMode}
							onMove={movePipelineRow}
						>
							<Table
								rowKey="id"
								columns={columns}
								expandedRowRender={expandedRowView}
								expandable={expandableConfig}
								components={tableComponents}
								dataSource={visibleCurrPipelines}
								onRow={onRowHandler}
								footer={footer}
								pagination={false}
							/>
						</SortableTable>
						{isEditingActionMode && (
							<SaveConfigButton
								showSaveButton={Boolean(showSaveButton)}
								onSaveConfigurationHandler={onSaveConfigurationHandler}
								onCancelConfigurationHandler={onCancelConfigurationHandler}
							/>
						)}
					</div>
				</>
			) : (
				<div className={listStyles.listContainer}>
					<PipelinesListEmptyState />
				</div>
			)}
		</>
	);
}

interface PipelineListsViewProps {
	isActionType: string;
	setActionType: (actionType?: ActionType) => void;
	isActionMode: string;
	setActionMode: (actionMode: ActionMode) => void;
	pipelineData: Pipeline;
	refetchPipelineLists: VoidFunction;
}

interface ExpandRowConfig {
	expanded: boolean;
	onExpand: (record: PipelineData, e: React.MouseEvent<HTMLElement>) => void;
	record: PipelineData;
}

export interface AlertMessage {
	title: string;
	descrition: string;
	buttontext: string;
	onOk: VoidFunction;
	onCancel?: VoidFunction;
	className?: string;
}

export default PipelineListsView;
