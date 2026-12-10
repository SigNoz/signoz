import { Controller, useForm } from 'react-hook-form';
import { Button } from '@signozhq/ui/button';
import { Form } from '@signozhq/ui/form';
import { InputField } from '@signozhq/ui/input';

import styles from './RoutingNoteForm.module.scss';

interface RoutingNoteFormProps {
	routingNote: string | null | undefined;
	isAdmin: boolean;
	isUpdating: boolean;
	onSave: (routingNote: string | null) => Promise<boolean>;
}

interface RoutingNoteFormValues {
	routingNote: string;
}

export default function RoutingNoteForm({
	routingNote,
	isAdmin,
	isUpdating,
	onSave,
}: RoutingNoteFormProps): JSX.Element {
	const form = useForm<RoutingNoteFormValues>({
		defaultValues: { routingNote: routingNote ?? '' },
	});

	const save = async (values: RoutingNoteFormValues): Promise<void> => {
		const trimmed = values.routingNote.trim();
		if (await onSave(trimmed || null)) {
			form.reset({ routingNote: trimmed });
		}
	};

	return (
		<Form
			testId="drawer-routing-note-form"
			onSubmit={(event): void => {
				void form.handleSubmit(save)(event);
			}}
		>
			<div className={styles.controls}>
				<div className={styles.field}>
					<Controller
						control={form.control}
						name="routingNote"
						render={({ field }): JSX.Element => (
							<InputField
								label="Routing note for Noz"
								placeholder="Optional guidance on when Noz should query this connector"
								disabled={!isAdmin || isUpdating}
								disabledTooltip={
									isAdmin
										? 'Saving changes'
										: 'Only workspace admins can modify connectors'
								}
								testId="drawer-routing-note-input"
								{...field}
							/>
						)}
					/>
				</div>
				{isAdmin && form.formState.isDirty && (
					<Button
						type="submit"
						size="sm"
						variant="solid"
						color="primary"
						loading={isUpdating}
						testId="drawer-save-note-button"
					>
						Save
					</Button>
				)}
			</div>
		</Form>
	);
}
