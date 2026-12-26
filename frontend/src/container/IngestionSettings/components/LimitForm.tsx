import { useMemo } from 'react';
import { Button } from '@signozhq/ui/button';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import {
	buildIngestionKeyAttachPermission,
	buildIngestionLimitUpdatePermission,
	IngestionLimitCreatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/ingestion.permissions';

import type { EditingLimit, UseLimitEditorReturn } from '../types';
import LimitWindowField from './LimitWindowField';

interface LimitFormProps {
	editor: UseLimitEditorReturn;
	editing: EditingLimit;
}

function LimitForm({ editor, editing }: LimitFormProps): JSX.Element {
	const { form, isSaving, saveError, save, discard } = editor;
	const {
		keyId,
		limitId,
		signal: { usesCount },
	} = editing;

	const permissions = useMemo(() => {
		if (!keyId) {
			return [];
		}
		return limitId
			? [buildIngestionLimitUpdatePermission(limitId)]
			: [IngestionLimitCreatePermission, buildIngestionKeyAttachPermission(keyId)];
	}, [keyId, limitId]);

	return (
		<div className="edit-ingestion-key-limit-form">
			<div className="signal-limit-edit-mode">
				<LimitWindowField form={form} window="day" usesCount={usesCount} />
				<LimitWindowField form={form} window="second" usesCount={usesCount} />
			</div>

			{!isSaving && saveError && <div className="error">{saveError}</div>}

			<div className="signal-limit-save-discard">
				<AuthZButton
					color="primary"
					variant="solid"
					size="sm"
					loading={isSaving}
					onClick={save}
					testId="ingestion-limit-save-btn"
					checks={permissions}
				>
					Save
				</AuthZButton>
				<Button
					disabledTooltip="Wait for the limit to save"
					variant="outlined"
					color="secondary"
					size="sm"
					disabled={isSaving}
					onClick={discard}
				>
					Discard
				</Button>
				<span className="signal-limit-alert-helper">
					You can set up an alert after saving
				</span>
			</div>
		</div>
	);
}

export default LimitForm;
