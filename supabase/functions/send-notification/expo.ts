const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

interface ExpoTicket {
	status: "ok" | "error";
	message?: string;
}

export async function sendExpoChunk(
	messages: Record<string, unknown>[],
	expoAccessToken: string | null,
	fetchImplementation: typeof fetch = fetch,
): Promise<{ sent: number; failed: number }> {
	const headers: Record<string, string> = {
		Accept: "application/json",
		"Content-Type": "application/json",
	};
	if (expoAccessToken) {
		headers.Authorization = `Bearer ${expoAccessToken}`;
	}

	const response = await fetchImplementation(EXPO_PUSH_URL, {
		method: "POST",
		headers,
		body: JSON.stringify(messages),
	});
	if (!response.ok) {
		throw new Error(`Expo Push API returned HTTP ${response.status}`);
	}

	const payload = (await response.json()) as {
		data?: ExpoTicket[];
		errors?: unknown[];
	};
	const tickets = payload.data ?? [];
	const failed =
		messages.length -
		tickets.filter((ticket) => ticket.status === "ok").length;
	return { sent: messages.length - failed, failed };
}
