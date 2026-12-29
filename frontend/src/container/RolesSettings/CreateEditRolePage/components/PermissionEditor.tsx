import { useCallback, useRef, useState } from 'react';
import { SolidAlertTriangle } from '@signozhq/icons';
import { ButtonGroup } from '@signozhq/ui/button-group';
import { AlertDialog } from '@signozhq/ui/alert-dialog';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';
import { Skeleton } from 'antd';
import type { AuthZResource, AuthZVerb } from 'lib/authz/hooks/useAuthZ/types';

import { useVisibleResources } from '../../hooks/useVisibleResources';
import { PermissionScope, ResourcePermissions } from '../../types';
import type { EditorMode, JsonEditorRef } from './JsonEditor.types';
import JsonEditor from './JsonEditor';
import ResourceCard from './ResourceCard';

import styles from './PermissionEditor.module.scss';

interface PermissionEditorProps {
	resources: ResourcePermissions[];
	mode: EditorMode;
	onModeChange: (mode: EditorMode) => void;
	onResourceChange: (resources: ResourcePermissions[]) => void;
	onJsonValidityChange?: (hasError: boolean) => void;
	isLoading?: boolean;
	validationErrors?: Set<string>;
}

function PermissionEditor({
	resources,
	mode,
	onModeChange,
	onResourceChange,
	onJsonValidityChange,
	isLoading = false,
	validationErrors,
}: PermissionEditorProps): JSX.Element {
	const jsonEditorRef = useRef<JsonEditorRef>(null);
	const visibleResources = useVisibleResources(resources);

	const handleJsonValidityChange = useCallback(
		(hasError: boolean): void => {
			onJsonValidityChange?.(mode === 'json' && hasError);
		},
		[mode, onJsonValidityChange],
	);
	const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
	const [expandedResources, setExpandedResources] = useState<Set<string>>(
		new Set(),
	);

	const handleExpandAll = useCallback((): void => {
		setExpandedResources(new Set(visibleResources.map((r) => r.resourceId)));
	}, [visibleResources]);

	const handleCollapseAll = useCallback((): void => {
		setExpandedResources(new Set());
	}, []);

	const handleExpandChange = useCallback(
		(resourceId: string) =>
			(expanded: boolean): void => {
				setExpandedResources((prev) => {
					const next = new Set(prev);
					if (expanded) {
						next.add(resourceId);
					} else {
						next.delete(resourceId);
					}
					return next;
				});
			},
		[],
	);

	const handleActionChange = useCallback(
		(
			resourceId: AuthZResource,
			action: AuthZVerb,
			scope: PermissionScope,
			selectedIds: string[],
		): void => {
			const updatedResources = resources.map((r) => {
				if (r.resourceId !== resourceId) {
					return r;
				}
				return {
					...r,
					actions: {
						...r.actions,
						[action]: {
							scope: scope,
							selectedIds,
						},
					},
				};
			});
			onResourceChange(updatedResources);
		},
		[resources, onResourceChange],
	);

	const handleJsonChange = useCallback(
		(updatedResources: ResourcePermissions[]): void => {
			onResourceChange(updatedResources);
		},
		[onResourceChange],
	);

	const handleModeChange = useCallback(
		(value: string): void => {
			const newMode = value as EditorMode;

			if (
				newMode === 'interactive' &&
				mode === 'json' &&
				jsonEditorRef.current?.hasParseError()
			) {
				setShowDiscardConfirm(true);
				return;
			}

			if (newMode === 'interactive') {
				onJsonValidityChange?.(false);
			}

			onModeChange(newMode);
		},
		[mode, onModeChange, onJsonValidityChange],
	);

	const handleDiscardConfirm = useCallback((): void => {
		onJsonValidityChange?.(false);
		onModeChange('interactive');
		setShowDiscardConfirm(false);
	}, [onModeChange, onJsonValidityChange]);

	const handleDiscardCancel = useCallback((): void => {
		setShowDiscardConfirm(false);
	}, []);

	if (isLoading) {
		return (
			<div className={styles.permissionEditor}>
				<Skeleton active paragraph={{ rows: 6 }} />
			</div>
		);
	}

	return (
		<div className={styles.permissionEditor} data-testid="permission-editor">
			<div className={styles.permissionEditorHeader}>
				<Typography
					variant="uppercase"
					size="small"
					weight="medium"
					color="secondary"
					as="span"
					textOverflow="wrap"
				>
					Transaction Groups
				</Typography>
				<hr className={styles.permissionEditorDivider} />
				<ToggleGroup
					variant="outlined"
					color="secondary"
					type="single"
					size="sm"
					value={mode}
					onChange={handleModeChange}
					testId="permission-editor-mode"
					items={[
						{
							value: 'interactive',
							label: 'Interactive',
							testId: 'permission-editor-mode-interactive',
						},
						{
							value: 'json',
							label: 'JSON',
							testId: 'permission-editor-mode-json',
						},
					]}
				/>
			</div>

			<div className={styles.permissionEditorContent}>
				{mode === 'interactive' ? (
					<>
						<div className={styles.permissionEditorCollapseAction}>
							<ButtonGroup
								variant="outlined"
								color="secondary"
								size="sm"
								testId="toggle-all-group"
								items={[
									{
										value: 'expand-all',
										label: 'Expand all',
										onClick: handleExpandAll,
										testId: 'expand-all-button',
									},
									{
										value: 'collapse-all',
										label: 'Collapse all',
										onClick: handleCollapseAll,
										testId: 'collapse-all-button',
									},
								]}
							/>
						</div>
						<div className={styles.permissionEditorResourceList}>
							{visibleResources.map((resource) => (
								<ResourceCard
									key={resource.resourceId}
									resource={resource}
									onActionChange={handleActionChange}
									isExpanded={expandedResources.has(resource.resourceId)}
									onExpandChange={handleExpandChange(resource.resourceId)}
									validationErrors={validationErrors}
								/>
							))}
						</div>
					</>
				) : (
					<JsonEditor
						ref={jsonEditorRef}
						resources={resources}
						mode={mode}
						onChange={handleJsonChange}
						onValidityChange={handleJsonValidityChange}
					/>
				)}
			</div>

			<AlertDialog
				open={showDiscardConfirm}
				title="Discard JSON changes?"
				titleIcon={<SolidAlertTriangle size={14} color="#fdd600" />}
				confirmText="Discard"
				color="danger"
				cancelText="Stay in JSON"
				onConfirm={handleDiscardConfirm}
				onCancel={handleDiscardCancel}
			>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					The JSON contains errors and cannot be parsed. Switching to Interactive
					mode will discard your changes.
				</Typography>
			</AlertDialog>
		</div>
	);
}

export default PermissionEditor;
