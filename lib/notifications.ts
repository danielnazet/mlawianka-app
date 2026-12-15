import { supabase } from "./supabase";

interface SendPushOptions {
	title: string;
	body: string;
	data?: Record<string, unknown>;
	targetTeamIds?: number[] | null;
	isImportant?: boolean;
}

export interface SendPushResult {
	recipients: number;
	sent: number;
	failed: number;
}

export class PushNotificationError extends Error {
	readonly result?: SendPushResult;

	constructor(message: string, result?: SendPushResult) {
		super(message);
		this.name = "PushNotificationError";
		this.result = result;
	}
}

export async function sendExpoPushNotification({
	title,
	body,
	data = {},
	targetTeamIds,
	isImportant = false,
}: SendPushOptions): Promise<SendPushResult> {
	const { data: result, error } = await supabase.functions.invoke(
		"send-notification",
		{
			body: {
				title,
				body,
				data,
				targetTeamIds: targetTeamIds ?? null,
				isImportant,
			},
		},
	);

	if (error) {
		throw new PushNotificationError(
			`Nie udało się wysłać powiadomienia push: ${error.message}`,
		);
	}

	const typedResult = result as SendPushResult | null;
	if (
		!typedResult ||
		!Number.isInteger(typedResult.recipients) ||
		!Number.isInteger(typedResult.sent) ||
		!Number.isInteger(typedResult.failed)
	) {
		throw new PushNotificationError(
			"Funkcja powiadomień zwróciła nieprawidłowy wynik.",
		);
	}
	if (typedResult.failed > 0) {
		throw new PushNotificationError(
			`Nie dostarczono ${typedResult.failed} z ${typedResult.recipients} powiadomień.`,
			typedResult,
		);
	}

	return typedResult;
}

export function logPushNotificationError(error: unknown): void {
	console.error("[Push Notification] Błąd wysyłki:", error);
}
