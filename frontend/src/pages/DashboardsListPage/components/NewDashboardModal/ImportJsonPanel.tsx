import { type ChangeEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buildRoutePath } from 'lib/router/buildRoutePath';
import { Button } from '@signozhq/ui/button';
import { toast } from '@signozhq/ui/toast';
import { Typography } from '@signozhq/ui/typography';
import { CircleAlert, MonitorDot, MoveRight } from '@signozhq/icons';
import logEvent from 'api/common/logEvent';
import { createDashboardV2 } from 'api/generated/services/dashboard';
import ROUTES from 'constants/routes';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { useErrorModal } from 'providers/ErrorModalProvider';
import { DashboardListEvents } from 'pages/DashboardsListPage/constants/events';
import APIError from 'types/api/error';

import { isValidDashboardImage } from 'pages/DashboardPage/DashboardContainer/dashboardIcons';
import { dashboardDurationError } from 'pages/DashboardPage/DashboardContainer/utils/dashboardDuration';

import { normalizeToPostable } from './importUtils';
import JsonEditor from './JsonEditor';

import styles from './NewDashboardModal.module.scss';

interface Props {
	onClose: () => void;
}

function ImportJsonPanel({ onClose }: Props): JSX.Element {
	const { safeNavigate } = useSafeNavigate();
	const { t } = useTranslation(['dashboard', 'common']);
	const { showErrorModal } = useErrorModal();

	const [editorValue, setEditorValue] = useState('');
	const [isUploadError, setIsUploadError] = useState(false);
	const [isCreateError, setIsCreateError] = useState(false);
	const [isCreating, setIsCreating] = useState(false);

	const fileInputRef = useRef<HTMLInputElement>(null);

	const handleUpload = (event: ChangeEvent<HTMLInputElement>): void => {
		const file = event.target.files?.[0];
		// Picking the same file again must fire `change`.
		event.target.value = '';
		if (!file) {
			return;
		}
		const reader = new FileReader();
		reader.onload = (event): void => {
			try {
				const target = event.target?.result;
				if (typeof target !== 'string') {
					return;
				}
				const parsed = JSON.parse(target);
				setEditorValue(JSON.stringify(parsed, null, 2));
				setIsUploadError(false);
			} catch {
				setIsUploadError(true);
				void logEvent(DashboardListEvents.ImportFailed, { reason: 'parse' });
			}
		};
		reader.readAsText(file);
	};

	const handleImport = async (): Promise<void> => {
		try {
			setIsCreating(true);
			void logEvent('Dashboard List V2: Import and next clicked', {});
			const parsed = JSON.parse(editorValue) as Record<string, unknown>;
			const payload = normalizeToPostable(parsed);
			// Only an icon/logo path or a base64 image is a storable `image`; reject
			// URLs/markup/other rather than import a value that won't render.
			if (!isValidDashboardImage(payload.image)) {
				setIsCreateError(true);
				void logEvent(DashboardListEvents.ImportFailed, {
					reason: 'invalid-image',
				});
				toast.danger(
					'Dashboard "image" must be an /assets/Icons or /assets/Logos path, or a base64 image',
					{ action: { label: 'Dismiss' } },
				);
				return;
			}
			const durationError = dashboardDurationError(payload.spec?.duration);
			if (durationError) {
				setIsCreateError(true);
				void logEvent(DashboardListEvents.ImportFailed, {
					reason: 'invalid-duration',
				});
				toast.danger(durationError, { action: { label: 'Dismiss' } });
				return;
			}
			const response = await createDashboardV2(payload);
			void logEvent(DashboardListEvents.DashboardCreated, { method: 'import' });
			onClose();
			safeNavigate(
				buildRoutePath(ROUTES.DASHBOARD, { dashboardId: response.data.id }),
			);
		} catch (error) {
			showErrorModal(error as APIError);
			setIsCreateError(true);
			void logEvent(DashboardListEvents.ImportFailed, { reason: 'schema' });
			toast.danger(
				error instanceof Error ? error.message : t('error_loading_json'),
				{ action: { label: 'Dismiss' } },
			);
		} finally {
			setIsCreating(false);
		}
	};

	return (
		<div className={styles.panel}>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				as="span"
				textOverflow="wrap"
			>
				{t('import_json')}
			</Typography>

			<JsonEditor value={editorValue} onChange={setEditorValue} height="280px" />

			{(isCreateError || isUploadError) && (
				<div className={styles.jsonError}>
					<CircleAlert size="md" color="var(--danger-background)" />
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="danger"
						as="span"
						textOverflow="wrap"
					>
						{isUploadError ? t('error_upload_json') : t('error_loading_json')}
					</Typography>
				</div>
			)}

			<div className={styles.importFooter}>
				<input
					ref={fileInputRef}
					type="file"
					accept=".json"
					hidden
					onChange={handleUpload}
					data-testid="upload-json-input"
				/>
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					prefix={<MonitorDot size={14} />}
					testId="upload-json-file"
					onClick={(): void => {
						void logEvent('Dashboard List V2: Upload JSON file clicked', {});
						fileInputRef.current?.click();
					}}
				>
					{t('upload_json_file')}
				</Button>

				<Button
					variant="solid"
					color="primary"
					size="md"
					loading={isCreating}
					suffix={<MoveRight size={14} />}
					testId="import-json-submit"
					onClick={handleImport}
				>
					{t('import_and_next')}
				</Button>
			</div>
		</div>
	);
}

export default ImportJsonPanel;
