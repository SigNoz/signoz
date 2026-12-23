import { Check, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Checkbox } from '@signozhq/ui/checkbox';
import { Dialog } from '@signozhq/ui/dialog';
import { Input } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';
import { textContainsVariableReference } from 'lib/dashboardVariables/variableReference';

import type {
	VariableImpactMode,
	VariableUsage,
} from '../utils/variableUsages';
import { useVariableImpactState } from './useVariableImpactState';
import styles from './VariableImpactDialog.module.scss';

const KIND_LABEL: Record<VariableUsage['kind'], string> = {
	builder: 'Query builder',
	promql: 'PromQL',
	clickhouse: 'ClickHouse',
	variable: 'Variable',
	text: 'Markdown body',
};

const MAX_ROWS = 4;
const APPROX_CHARS_PER_ROW = 80;

/** Rows that fit the text, wrapped lines included, up to `MAX_ROWS`. */
const getRowCount = (text: string): number =>
	Math.min(
		MAX_ROWS,
		text
			.split('\n')
			.reduce(
				(rows, line) =>
					rows + Math.max(1, Math.ceil(line.length / APPROX_CHARS_PER_ROW)),
				0,
			),
	);

interface VariableImpactDialogProps {
	open: boolean;
	mode: VariableImpactMode;
	/** The variable being renamed/deleted (its current name). */
	variableName: string;
	/** The new name (rename mode only). */
	newName?: string;
	usages: VariableUsage[];
	isLoading: boolean;
	onConfirm: (resolvedUsages: VariableUsage[]) => void;
	onClose: () => void;
}

/**
 * Blocks a rename/delete of a referenced variable behind a review step: lists
 * every usage across panel queries (builder / PromQL / ClickHouse) and other
 * variables, shows the current vs resulting query, and lets the user edit each
 * result or exclude it before applying.
 */
function VariableImpactDialog({
	open,
	mode,
	variableName,
	newName,
	usages,
	isLoading,
	onConfirm,
	onClose,
}: VariableImpactDialogProps): JSX.Element {
	const { rows, setResultingText, toggleIncluded, resolvedUsages } =
		useVariableImpactState(usages, open);

	const isRename = mode === 'rename';
	const isDelete = mode === 'delete';
	const count = usages.length;
	const plural = count === 1 ? '' : 's';
	let intro: string;
	if (isRename) {
		intro = `$${variableName} is used in ${count} place${plural}. Review the updated queries before renaming to $${newName}.`;
	} else if (isDelete) {
		intro = `$${variableName} is used in ${count} place${plural}. Edit or remove each usage before deleting.`;
	} else {
		intro = `Applying $${variableName} can update upto ${count} panel quer${count === 1 ? 'y' : 'ies'}. Review the changes before applying.`;
	}
	const confirmLabel = isRename ? 'Rename' : isDelete ? 'Delete' : 'Apply';

	const footer = (
		<>
			<Button
				size="md"
				variant="solid"
				color="secondary"
				onClick={onClose}
				testId="variable-impact-cancel"
				prefix={<X size={12} />}
			>
				Cancel
			</Button>
			<Button
				size="md"
				variant="solid"
				color={isDelete ? 'danger' : 'primary'}
				loading={isLoading}
				onClick={(): void => onConfirm(resolvedUsages)}
				testId="variable-impact-confirm"
				prefix={<Check size={12} />}
			>
				{confirmLabel}
			</Button>
		</>
	);

	return (
		<Dialog
			open={open}
			onClose={(): void => onClose()}
			title={
				// eslint-disable-next-line no-nested-ternary
				isRename
					? `Rename $${variableName}`
					: isDelete
						? `Delete $${variableName}`
						: `Apply $${variableName} to panels`
			}
			width="wide"
			footerSuffix={footer}
		>
			<div className={styles.body}>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="secondary"
					as="span"
					textOverflow="wrap"
				>
					{intro}
				</Typography>
				<div className={styles.rows}>
					{rows.map((row) => {
						// Only warn on delete: an apply result is meant to reference the variable.
						const stillReferences =
							isDelete &&
							row.included &&
							textContainsVariableReference(row.resultingText, variableName);
						return (
							<div
								key={row.id}
								className={styles.row}
								data-testid={`variable-impact-row-${row.id}`}
							>
								<div className={styles.rowHeader}>
									<Checkbox
										color="primary"
										value={row.included}
										onChange={(): void => toggleIncluded(row.id)}
										testId={`variable-impact-include-${row.id}`}
									>
										<span className={styles.sourceLabel}>{row.sourceLabel}</span>
									</Checkbox>
									<span className={styles.kindTag}>{KIND_LABEL[row.kind]}</span>
								</div>
								<div className={styles.field}>
									<Typography
										variant="uppercase"
										size="small"
										weight="regular"
										color="secondary"
										as="span"
										textOverflow="wrap"
									>
										Current
									</Typography>
									<Input.TextArea
										enterKeyHint="enter"
										value={row.currentText}
										disabled
										disabledTooltip={undefined}
										rows={getRowCount(row.currentText)}
									/>
								</div>
								<div className={styles.field}>
									<Typography
										variant="uppercase"
										size="small"
										weight="regular"
										color="secondary"
										as="span"
										textOverflow="wrap"
									>
										Result
									</Typography>
									<Input.TextArea
										enterKeyHint="enter"
										value={row.resultingText}
										disabled={!row.included}
										disabledTooltip="Include this usage to edit its result"
										rows={getRowCount(row.resultingText)}
										onChange={(e): void => setResultingText(row.id, e.target.value)}
										testId={`variable-impact-result-${row.id}`}
									/>
									{stillReferences ? (
										<Typography
											variant="paragraph"
											size="small"
											weight="regular"
											color="warning"
											as="span"
											textOverflow="wrap"
										>
											Still references ${variableName}
										</Typography>
									) : null}
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</Dialog>
	);
}

export default VariableImpactDialog;
