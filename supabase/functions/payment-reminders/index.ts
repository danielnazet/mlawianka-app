/* eslint-disable import/no-unresolved */
import {
	createClient,
	type SupabaseClient,
} from "jsr:@supabase/supabase-js@2";
import {
	aggregatePaymentRecipients,
	formatReminderBody,
	getWarsawSchedule,
	REMINDER_TYPE,
	type FeeRow,
	type ParentProfile,
	type ParentRelation,
	type PaymentReminderRecipient,
} from "./reminder.ts";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const CHUNK_SIZE = 100;
const QUERY_PAGE_SIZE = 1000;
const QUERY_BATCH_SIZE = 200;

interface ClaimedRecipient extends PaymentReminderRecipient {
	deliveryId: number;
}

interface ExpoTicket {
	status: "ok" | "error";
	message?: string;
}

interface ExpoResponse {
	data?: ExpoTicket[];
	errors?: unknown[];
}

interface PaymentRemindersDatabase {
	public: {
		Tables: {
			player_monthly_fees: {
				Row: FeeRow & Record<string, unknown>;
				Insert: Record<string, unknown>;
				Update: Record<string, unknown>;
				Relationships: [];
			};
			parent_children: {
				Row: ParentRelation & Record<string, unknown>;
				Insert: Record<string, unknown>;
				Update: Record<string, unknown>;
				Relationships: [];
			};
			profiles: {
				Row: ParentProfile & Record<string, unknown>;
				Insert: Record<string, unknown>;
				Update: Record<string, unknown>;
				Relationships: [];
			};
		};
		Views: Record<never, never>;
		Functions: {
			claim_payment_reminder_delivery: {
				Args: {
					p_parent_id: string;
					p_period_month: string;
					p_reminder_type: string;
					p_allow_retry: boolean;
				};
				Returns: number | null;
			};
			complete_payment_reminder_delivery: {
				Args: {
					p_delivery_id: number;
					p_status: "sent" | "failed";
					p_error: string | null;
				};
				Returns: undefined;
			};
		};
		Enums: Record<never, never>;
		CompositeTypes: Record<never, never>;
	};
}

type PaymentRemindersClient = SupabaseClient<PaymentRemindersDatabase>;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

function getRequiredEnvironment(name: string): string {
	const value = Deno.env.get(name);
	if (!value) {
		throw new Error(`Missing required environment variable: ${name}`);
	}
	return value;
}

function secretsMatch(received: string | null, expected: string): boolean {
	if (!received || received.length !== expected.length) {
		return false;
	}

	let difference = 0;
	for (let index = 0; index < expected.length; index += 1) {
		difference |= received.charCodeAt(index) ^ expected.charCodeAt(index);
	}
	return difference === 0;
}

async function loadRecipients(
	supabase: PaymentRemindersClient,
	periodMonth: string,
): Promise<PaymentReminderRecipient[]> {
	const feeRows: FeeRow[] = [];
	for (
		let offset = 0;
		offset < Number.MAX_SAFE_INTEGER;
		offset += QUERY_PAGE_SIZE
	) {
		const { data: fees, error: feesError } = await supabase
			.from("player_monthly_fees")
			.select("player_id, period_month, expected_cents, paid_cents, due_date")
			.eq("period_month", periodMonth)
			.gt("expected_cents", 0)
			.range(offset, offset + QUERY_PAGE_SIZE - 1);

		if (feesError) {
			throw new Error(
				`Cannot load monthly fees: ${feesError.code ?? "query_error"}`,
			);
		}
		const page = (fees ?? []) as FeeRow[];
		feeRows.push(...page);
		if (page.length < QUERY_PAGE_SIZE) {
			break;
		}
	}

	const unpaidChildIds = [
		...new Set(
			feeRows
				.filter(
					(fee) =>
						fee.expected_cents > 0 && fee.paid_cents < fee.expected_cents,
				)
				.map((fee) => fee.player_id),
		),
	];

	if (unpaidChildIds.length === 0) {
		return [];
	}

	const relationRows: ParentRelation[] = [];
	for (
		let batchStart = 0;
		batchStart < unpaidChildIds.length;
		batchStart += QUERY_BATCH_SIZE
	) {
		const childBatch = unpaidChildIds.slice(
			batchStart,
			batchStart + QUERY_BATCH_SIZE,
		);
		for (
			let offset = 0;
			offset < Number.MAX_SAFE_INTEGER;
			offset += QUERY_PAGE_SIZE
		) {
			const { data: relations, error: relationsError } = await supabase
				.from("parent_children")
				.select("parent_id, child_id")
				.in("child_id", childBatch)
				.range(offset, offset + QUERY_PAGE_SIZE - 1);

			if (relationsError) {
				throw new Error(
					`Cannot load parent-child relations: ${relationsError.code ?? "query_error"}`,
				);
			}
			const page = (relations ?? []) as ParentRelation[];
			relationRows.push(...page);
			if (page.length < QUERY_PAGE_SIZE) {
				break;
			}
		}
	}

	const parentIds = [...new Set(relationRows.map((relation) => relation.parent_id))];
	if (parentIds.length === 0) {
		return [];
	}

	const parentProfiles: ParentProfile[] = [];
	for (
		let batchStart = 0;
		batchStart < parentIds.length;
		batchStart += QUERY_BATCH_SIZE
	) {
		const parentBatch = parentIds.slice(
			batchStart,
			batchStart + QUERY_BATCH_SIZE,
		);
		const { data: profiles, error: profilesError } = await supabase
			.from("profiles")
			.select("id, role, push_token, push_notifications_enabled")
			.in("id", parentBatch)
			.eq("role", "parent")
			.eq("push_notifications_enabled", true)
			.not("push_token", "is", null);

		if (profilesError) {
			throw new Error(
				`Cannot load parent notification profiles: ${profilesError.code ?? "query_error"}`,
			);
		}
		parentProfiles.push(...((profiles ?? []) as ParentProfile[]));
	}

	return aggregatePaymentRecipients(
		feeRows,
		relationRows,
		parentProfiles,
	);
}

async function claimDeliveries(
	supabase: PaymentRemindersClient,
	recipients: PaymentReminderRecipient[],
	periodMonth: string,
	allowRetry: boolean,
): Promise<ClaimedRecipient[]> {
	const claimed: ClaimedRecipient[] = [];

	for (const recipient of recipients) {
		const { data, error } = await supabase.rpc(
			"claim_payment_reminder_delivery",
			{
				p_parent_id: recipient.parentId,
				p_period_month: periodMonth,
				p_reminder_type: REMINDER_TYPE,
				p_allow_retry: allowRetry,
			},
		);

		if (error) {
			throw new Error(
				`Cannot claim payment reminder delivery: ${error.code ?? "rpc_error"}`,
			);
		}
		if (data !== null && typeof data === "number") {
			claimed.push({ ...recipient, deliveryId: data });
		}
	}

	return claimed;
}

async function completeDelivery(
	supabase: PaymentRemindersClient,
	deliveryId: number,
	status: "sent" | "failed",
	error: string | null = null,
): Promise<void> {
	const { error: completionError } = await supabase.rpc(
		"complete_payment_reminder_delivery",
		{
			p_delivery_id: deliveryId,
			p_status: status,
			p_error: error,
		},
	);

	if (completionError) {
		throw new Error(
			`Cannot update payment reminder delivery: ${completionError.code ?? "rpc_error"}`,
		);
	}
}

async function sendChunk(
	supabase: PaymentRemindersClient,
	recipients: ClaimedRecipient[],
	monthLabel: string,
	periodMonth: string,
	expoAccessToken: string | null,
): Promise<{ sent: number; failed: number }> {
	let response: Response;
	try {
		const headers: Record<string, string> = {
			Accept: "application/json",
			"Content-Type": "application/json",
		};
		if (expoAccessToken) {
			headers.Authorization = `Bearer ${expoAccessToken}`;
		}

		response = await fetch(EXPO_PUSH_URL, {
			method: "POST",
			headers,
			body: JSON.stringify(
				recipients.map((recipient) => ({
					to: recipient.pushToken,
					sound: "default",
					title: "Przypomnienie o składce",
					body: formatReminderBody(recipient, monthLabel),
					priority: "default",
					channelId: "default",
					data: {
						screen: "/profile/payments",
						type: "payment_reminder",
						periodMonth,
						reminderType: REMINDER_TYPE,
					},
				})),
			),
		});
	} catch (error) {
		console.error("[payment-reminders] Expo request failed", error);
		await Promise.all(
			recipients.map((recipient) =>
				completeDelivery(
					supabase,
					recipient.deliveryId,
					"failed",
					"Expo Push API request failed",
				),
			),
		);
		return { sent: 0, failed: recipients.length };
	}

	if (!response.ok) {
		await Promise.all(
			recipients.map((recipient) =>
				completeDelivery(
					supabase,
					recipient.deliveryId,
					"failed",
					`Expo Push API returned HTTP ${response.status}`,
				),
			),
		);
		return { sent: 0, failed: recipients.length };
	}

	let payload: ExpoResponse;
	try {
		payload = (await response.json()) as ExpoResponse;
	} catch {
		await Promise.all(
			recipients.map((recipient) =>
				completeDelivery(
					supabase,
					recipient.deliveryId,
					"failed",
					"Expo Push API returned invalid JSON",
				),
			),
		);
		return { sent: 0, failed: recipients.length };
	}

	const tickets = payload.data ?? [];
	let sent = 0;
	let failed = 0;

	for (let index = 0; index < recipients.length; index += 1) {
		const ticket = tickets[index];
		if (ticket?.status === "ok") {
			await completeDelivery(
				supabase,
				recipients[index].deliveryId,
				"sent",
			);
			sent += 1;
		} else {
			await completeDelivery(
				supabase,
				recipients[index].deliveryId,
				"failed",
				ticket?.status === "error"
					? "Expo rejected the push ticket"
					: "Expo did not return a push ticket",
			);
			failed += 1;
		}
	}

	return { sent, failed };
}

Deno.serve(async (request) => {
	if (request.method !== "POST") {
		return jsonResponse({ error: "Method not allowed" }, 405);
	}

	let cronSecret: string;
	try {
		cronSecret = getRequiredEnvironment("PAYMENT_REMINDERS_CRON_SECRET");
	} catch (error) {
		console.error("[payment-reminders] Missing function configuration", error);
		return jsonResponse({ error: "Function is not configured" }, 500);
	}

	if (
		!secretsMatch(
			request.headers.get("x-payment-reminder-secret"),
			cronSecret,
		)
	) {
		return jsonResponse({ error: "Unauthorized" }, 401);
	}

	const schedule = getWarsawSchedule();
	if (
		schedule.day !== 10 ||
		(schedule.hour !== 9 && schedule.hour !== 10)
	) {
		return jsonResponse({
			skipped: true,
			reason: "outside_schedule",
			periodMonth: schedule.periodMonth,
		});
	}

	let supabase: PaymentRemindersClient;
	try {
		supabase = createClient<PaymentRemindersDatabase>(
			getRequiredEnvironment("SUPABASE_URL"),
			getRequiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
			{
				auth: {
					autoRefreshToken: false,
					persistSession: false,
				},
			},
		);
	} catch (error) {
		console.error("[payment-reminders] Missing Supabase configuration", error);
		return jsonResponse({ error: "Function is not configured" }, 500);
	}

	try {
		const recipients = await loadRecipients(supabase, schedule.periodMonth);
		const claimed = await claimDeliveries(
			supabase,
			recipients,
			schedule.periodMonth,
			schedule.hour === 10,
		);

		let sent = 0;
		let failed = 0;
		const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN") || null;
		for (let index = 0; index < claimed.length; index += CHUNK_SIZE) {
			const result = await sendChunk(
				supabase,
				claimed.slice(index, index + CHUNK_SIZE),
				schedule.monthLabel,
				schedule.periodMonth,
				expoAccessToken,
			);
			sent += result.sent;
			failed += result.failed;
		}

		return jsonResponse({
			periodMonth: schedule.periodMonth,
			recipients: recipients.length,
			claimed: claimed.length,
			sent,
			failed,
		});
	} catch (error) {
		console.error("[payment-reminders] Run failed", error);
		return jsonResponse({ error: "Payment reminder run failed" }, 500);
	}
});
