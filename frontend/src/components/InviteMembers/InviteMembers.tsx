import { CircleAlert, Plus, SolidCheckCircle2, Trash2 } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Input } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';
import cx from 'classnames';
import RolesSelect from 'components/RolesSelect/RolesSelect';

import styles from './InviteMembers.module.scss';
import InviteResultsCallout from './InviteResultsCallout';
import { InviteMembersProps } from './types';
import { useInviteMembers } from './useInviteMembers';

function InviteMembers({
	className,
	initialRowCount = 3,
	minRows = 1,
	emailPlaceholder = 'e.g. john@signoz.io',
	showHeader = true,
	showAddButton = true,
	onSuccess,
	onPartialSuccess,
	onAllFailed,
	renderFooter,
}: InviteMembersProps): JSX.Element {
	const {
		rows,
		emailValidity,
		hasInvalidEmails,
		hasInvalidRoles,
		isSubmitting,
		inviteResults,
		addRow,
		removeRow,
		updateEmail,
		updateRole,
		reset,
		submit,
		touchedRows,
		failedResults,
		allInvitedEmails,
	} = useInviteMembers({
		initialRowCount,
		minRows,
		onSuccess,
		onPartialSuccess,
		onAllFailed,
	});

	const canSubmit = !isSubmitting && touchedRows.length > 0;
	const canRemoveRow = rows.length > minRows;

	const getValidationErrorMessage = (): string => {
		if (hasInvalidEmails && hasInvalidRoles) {
			return 'Please enter valid emails and select roles for team members';
		}
		if (hasInvalidEmails) {
			return 'Please enter valid emails for team members';
		}
		return 'Please select roles for team members';
	};

	const hasValidationErrors = hasInvalidEmails || hasInvalidRoles;
	const hasResults = inviteResults !== null;
	const hasFailures = failedResults.length > 0;

	return (
		<div
			className={cx(styles.inviteMembers, className)}
			data-testid="invite-members"
		>
			<div className={styles.table}>
				{showHeader && (
					<div className={styles.header}>
						<span className={styles.headerCellEmail}>
							<Typography
								variant="paragraph"
								size="base"
								weight="bold"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								Email address
							</Typography>
						</span>
						<span className={styles.headerCellRole}>
							<Typography
								variant="paragraph"
								size="base"
								weight="bold"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								Roles
							</Typography>
						</span>
						<div className={styles.headerCellAction} />
					</div>
				)}

				<div className={styles.rows}>
					{rows.map((row) => (
						<div key={row.id} className={styles.row}>
							<div className={styles.cellEmail}>
								<Input
									type="email"
									placeholder={emailPlaceholder}
									value={row.email}
									onChange={(e): void => updateEmail(row.id, e.target.value)}
									name={`invite-email-${row.id}`}
									autoComplete="email"
									testId={`invite-email-${row.id}`}
								/>
								{emailValidity[row.id] === false && row.email.trim() !== '' && (
									<Typography
										variant="paragraph"
										size="small"
										weight="regular"
										color="danger"
										as="span"
										textOverflow="wrap"
									>
										Invalid email address
									</Typography>
								)}
							</div>

							<div className={styles.cellRole}>
								<RolesSelect
									mode="multiple"
									value={row.roleIds}
									onChange={(roleIds): void => updateRole(row.id, roleIds)}
									placeholder="Select roles"
									id={`invite-role-${row.id}`}
									testId={`invite-role-${row.id}`}
								/>
							</div>

							<div className={styles.cellAction}>
								{canRemoveRow && (
									<Button
										size="md"
										variant="solid"
										color="danger"
										onClick={(): void => removeRow(row.id)}
										aria-label="Remove row"
										testId={`invite-remove-${row.id}`}
										icon
									>
										<Trash2 size={12} />
									</Button>
								)}
							</div>
						</div>
					))}
				</div>

				{showAddButton && (
					<div className={styles.addRow}>
						<Button
							size="md"
							variant="dashed"
							color="secondary"
							prefix={<Plus size={12} />}
							onClick={addRow}
							testId="invite-add-row"
						>
							Add another
						</Button>
					</div>
				)}
			</div>

			{hasValidationErrors && (
				<div className={styles.callout}>
					<Callout
						color="danger"
						size="sm"
						icon={<CircleAlert />}
						testId="invite-validation-error"
					>
						{getValidationErrorMessage()}
					</Callout>
				</div>
			)}

			{hasResults && hasFailures && (
				<InviteResultsCallout
					color="danger"
					icon={<CircleAlert />}
					testId="invite-api-error"
					title={`${failedResults.length} invite(s) failed:`}
					items={failedResults}
				/>
			)}

			{allInvitedEmails.length > 0 && (
				<InviteResultsCallout
					color="success"
					icon={<SolidCheckCircle2 />}
					testId="invite-success"
					title={`${allInvitedEmails.length} invite(s) sent successfully:`}
					items={allInvitedEmails.map((email) => ({ email }))}
				/>
			)}

			{renderFooter?.({
				submit,
				reset,
				canSubmit,
				isSubmitting,
				touchedCount: touchedRows.length,
			})}
		</div>
	);
}

export default InviteMembers;
