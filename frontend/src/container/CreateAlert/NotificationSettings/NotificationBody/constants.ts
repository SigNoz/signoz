/** Sent when a rule has no body: the API needs one, and the form has no editor to write it. */
export const FALLBACK_NOTIFICATION_BODY =
	'**$rule.name** is $alert.status\n\n$annotations.description';
