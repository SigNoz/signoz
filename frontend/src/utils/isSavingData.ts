const SLOW_CONNECTIONS = ['slow-2g', '2g', '3g'];

/** Whether the browser reports data saver or a slow connection. Chromium only. */
export function isSavingData(): boolean {
	const { connection } = navigator;
	if (!connection) {
		return false;
	}
	return (
		connection.saveData || SLOW_CONNECTIONS.includes(connection.effectiveType)
	);
}
