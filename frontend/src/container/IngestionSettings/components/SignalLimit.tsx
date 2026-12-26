import { useCallback } from 'react';
import { BellPlus, PenLine, Plus, Trash2 } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import type {
	GatewaytypesIngestionKeyDTO,
	GatewaytypesLimitDTO,
} from 'api/generated/services/sigNoz.schemas';
import { navigate } from 'lib/router/navigation';
import { isNil } from 'lodash-es';

import type { SignalConfig, UseLimitEditorReturn } from '../types';
import { getCreateAlertUrl } from '../utils';
import LimitForm from './LimitForm';
import LimitUsage from './LimitUsage';

const EDITING_TOOLTIP = 'Finish editing the current limit first';

interface SignalLimitProps {
	apiKey: GatewaytypesIngestionKeyDTO;
	signal: SignalConfig;
	limit?: GatewaytypesLimitDTO;
	editor: UseLimitEditorReturn;
	onDeleteLimit: (
		apiKey: GatewaytypesIngestionKeyDTO,
		limit: GatewaytypesLimitDTO,
	) => void;
}

function SignalLimit({
	apiKey,
	signal,
	limit,
	editor,
	onDeleteLimit,
}: SignalLimitProps): JSX.Element {
	const { name, usesCount } = signal;
	const { editing, startEditing } = editor;
	const isEditingKey = !!editing && editing.keyId === apiKey.id;
	const dayLimit = limit?.config?.day;
	const hasDayLimit = !isNil(usesCount ? dayLimit?.count : dayLimit?.size);

	const handleEdit = useCallback(
		(): void => startEditing(apiKey, signal, limit),
		[apiKey, limit, signal, startEditing],
	);

	const handleDelete = useCallback((): void => {
		if (limit) {
			onDeleteLimit(apiKey, limit);
		}
	}, [apiKey, limit, onDeleteLimit]);

	const handleCreateAlert = useCallback((): void => {
		navigate(getCreateAlertUrl(apiKey, signal, limit));
	}, [apiKey, limit, signal]);

	return (
		<div className="signal">
			<div className="header">
				<div className="signal-name">{name}</div>
				<div className="actions">
					{limit ? (
						<>
							<Button
								disabledTooltip={EDITING_TOOLTIP}
								variant="link"
								size="sm"
								icon
								color="secondary"
								aria-label={`Edit ${name} limit`}
								testId={`edit-limit-btn-${name}`}
								disabled={isEditingKey}
								onClick={handleEdit}
							>
								<PenLine size={14} />
							</Button>
							<Button
								disabledTooltip={EDITING_TOOLTIP}
								variant="link"
								size="sm"
								icon
								color="danger"
								aria-label={`Delete ${name} limit`}
								testId={`ingestion-limit-delete-open-btn-${name}`}
								disabled={isEditingKey}
								onClick={handleDelete}
							>
								<Trash2 size={14} />
							</Button>
						</>
					) : (
						<Button
							disabledTooltip={EDITING_TOOLTIP}
							variant="outlined"
							size="sm"
							color="secondary"
							prefix={<Plus size={12} />}
							disabled={isEditingKey}
							onClick={handleEdit}
							testId={`ingestion-limit-add-btn-${name}`}
						>
							Limits
						</Button>
					)}
				</div>
			</div>

			<div className="signal-limit-values">
				{isEditingKey && editing.signal.name === name ? (
					<LimitForm editor={editor} editing={editing} />
				) : (
					<div className="signal-limit-view-mode">
						<div className="signal-limit-value">
							<LimitUsage
								label="Daily"
								window="day"
								usesCount={usesCount}
								limit={limit}
							/>
							{hasDayLimit && (
								<Button
									variant="solid"
									color="primary"
									onClick={handleCreateAlert}
									size="sm"
									testId={`set-alert-btn-${name}`}
									prefix={<BellPlus size={12} />}
								>
									Set alert
								</Button>
							)}
						</div>
						<div className="signal-limit-value">
							<LimitUsage
								label="Seconds"
								window="second"
								usesCount={usesCount}
								limit={limit}
							/>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}

export default SignalLimit;
