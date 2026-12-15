/* eslint-disable import/no-unresolved */
import {
	createClient,
	type SupabaseClient,
} from "jsr:@supabase/supabase-js@2";
import {
	normalizeTargetTeamIds,
	resolveNotificationRecipients,
	type NotificationProfile,
	type NotificationTeam,
	type ParentChildRelation,
} from "./recipients.ts";
import { sendExpoChunk } from "./expo.ts";

const CHUNK_SIZE = 100;
const QUERY_PAGE_SIZE = 1000;

const CORS_HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Headers":
		"authorization, x-client-info, apikey, content-type",
	"Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface NotificationRequest {
	title?: unknown;
	body?: unknown;
	data?: unknown;
	targetTeamIds?: unknown;
	isImportant?: unknown;
}

interface NotificationDatabase {
	public: {
		Tables: {
			profiles: {
				Row: NotificationProfile & Record<string, unknown>;
				Insert: Record<string, unknown>;
				Update: Record<string, unknown>;
				Relationships: [];
			};
			parent_children: {
				Row: ParentChildRelation & Record<string, unknown>;
				Insert: Record<string, unknown>;
				Update: Record<string, unknown>;
				Relationships: [];
			};
			teams: {
				Row: NotificationTeam & Record<string, unknown>;
				Insert: Record<string, unknown>;
				Update: Record<string, unknown>;
				Relationships: [];
			};
		};
		Views: Record<never, never>;
		Functions: Record<never, never>;
		Enums: Record<never, never>;
		CompositeTypes: Record<never, never>;
	};
}

type NotificationClient = SupabaseClient<NotificationDatabase>;

function jsonResponse(
	body: Record<string, unknown>,
	status = 200,
): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			...CORS_HEADERS,
			"Content-Type": "application/json",
		},
	});
}

function requiredEnvironment(name: string): string {
	const value = Deno.env.get(name);
	if (!value) throw new Error(`Missing required environment variable: ${name}`);
	return value;
}

async function parseRequest(request: Request): Promise<{
	title: string;
	body: string;
	data: Record<string, unknown>;
	targetTeamIds: number[] | null;
	isImportant: boolean;
}> {
	let payload: NotificationRequest;
	try {
		payload = (await request.json()) as NotificationRequest;
	} catch {
		throw new TypeError("Request body must be valid JSON");
	}

	const title = typeof payload.title === "string" ? payload.title.trim() : "";
	const body = typeof payload.body === "string" ? payload.body.trim() : "";
	if (!title || !body) {
		throw new TypeError("title and body are required");
	}
	if (title.length > 500 || body.length > 4000) {
		throw new TypeError("title or body is too long");
	}
	if (
		payload.data !== undefined &&
		(typeof payload.data !== "object" ||
			payload.data === null ||
			Array.isArray(payload.data))
	) {
		throw new TypeError("data must be an object");
	}

	return {
		title,
		body,
		data: (payload.data as Record<string, unknown> | undefined) ?? {},
		targetTeamIds: normalizeTargetTeamIds(payload.targetTeamIds),
		isImportant: payload.isImportant === true,
	};
}

Deno.serve(async (request) => {
	if (request.method === "OPTIONS") {
		return new Response("ok", { headers: CORS_HEADERS });
	}
	if (request.method !== "POST") {
		return jsonResponse({ error: "Method not allowed" }, 405);
	}

	const authorization = request.headers.get("Authorization");
	if (!authorization?.startsWith("Bearer ")) {
		return jsonResponse({ error: "Unauthorized" }, 401);
	}

	let parsed;
	try {
		parsed = await parseRequest(request);
	} catch (error) {
		return jsonResponse(
			{ error: error instanceof Error ? error.message : "Invalid request" },
			400,
		);
	}

	let supabase: NotificationClient;
	let senderId: string;
	try {
		const supabaseUrl = requiredEnvironment("SUPABASE_URL");
		const anonKey = requiredEnvironment("SUPABASE_ANON_KEY");
		const authClient = createClient(supabaseUrl, anonKey, {
			global: { headers: { Authorization: authorization } },
			auth: { autoRefreshToken: false, persistSession: false },
		});
		const jwt = authorization.slice("Bearer ".length);
		const { data: authData, error: authError } =
			await authClient.auth.getUser(jwt);
		if (authError || !authData.user) {
			return jsonResponse({ error: "Unauthorized" }, 401);
		}
		senderId = authData.user.id;
		supabase = createClient<NotificationDatabase>(
			supabaseUrl,
			requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
			{ auth: { autoRefreshToken: false, persistSession: false } },
		);
	} catch (error) {
		console.error("[send-notification] Authentication configuration failed", error);
		return jsonResponse({ error: "Function is not configured" }, 500);
	}

	try {
		const { data: sender, error: senderError } = await supabase
			.from("profiles")
			.select("id, role, team_id, push_token, push_notifications_enabled")
			.eq("id", senderId)
			.single();
		if (senderError || !sender || !["admin", "coach"].includes(sender.role ?? "")) {
			return jsonResponse({ error: "Forbidden" }, 403);
		}

		const targetIds = parsed.targetTeamIds;
		if (targetIds) {
			const { data: requestedTeams, error: teamsError } = await supabase
				.from("teams")
				.select("id, coach_id")
				.in("id", targetIds);
			if (teamsError) {
				throw new Error(`Cannot validate target teams: ${teamsError.code}`);
			}
			const actualTeamIds = new Set((requestedTeams ?? []).map((team) => team.id));
			if (
				targetIds.some((teamId) => !actualTeamIds.has(teamId)) ||
				(sender.role === "coach" &&
					targetIds.some(
						(teamId) =>
							teamId !== sender.team_id &&
							!requestedTeams?.some(
								(team) =>
									team.id === teamId && team.coach_id === senderId,
							),
					))
			) {
				return jsonResponse({ error: "Unauthorized target team" }, 403);
			}
		} else if (sender.role !== "admin") {
			return jsonResponse(
				{ error: "Coaches must target a managed team" },
				403,
			);
		}

		const profiles: NotificationProfile[] = [];
		const relations: ParentChildRelation[] = [];
		const teams: NotificationTeam[] = [];

		for (
			let offset = 0;
			offset < Number.MAX_SAFE_INTEGER;
			offset += QUERY_PAGE_SIZE
		) {
			const { data, error } = await supabase
				.from("profiles")
				.select(
					"id, role, team_id, push_token, push_notifications_enabled",
				)
				.order("id")
				.range(offset, offset + QUERY_PAGE_SIZE - 1);
			if (error) throw new Error(`Cannot load profiles: ${error.code}`);
			const page = (data ?? []) as NotificationProfile[];
			profiles.push(...page);
			if (page.length < QUERY_PAGE_SIZE) break;
		}

		for (
			let offset = 0;
			offset < Number.MAX_SAFE_INTEGER;
			offset += QUERY_PAGE_SIZE
		) {
			const { data, error } = await supabase
				.from("parent_children")
				.select("parent_id, child_id")
				.order("parent_id")
				.order("child_id")
				.range(offset, offset + QUERY_PAGE_SIZE - 1);
			if (error) throw new Error(`Cannot load parent links: ${error.code}`);
			const page = (data ?? []) as ParentChildRelation[];
			relations.push(...page);
			if (page.length < QUERY_PAGE_SIZE) break;
		}

		for (
			let offset = 0;
			offset < Number.MAX_SAFE_INTEGER;
			offset += QUERY_PAGE_SIZE
		) {
			const { data, error } = await supabase
				.from("teams")
				.select("id, coach_id")
				.order("id")
				.range(offset, offset + QUERY_PAGE_SIZE - 1);
			if (error) throw new Error(`Cannot load teams: ${error.code}`);
			const page = (data ?? []) as NotificationTeam[];
			teams.push(...page);
			if (page.length < QUERY_PAGE_SIZE) break;
		}

		const recipients = resolveNotificationRecipients(
			profiles,
			relations,
			teams,
			targetIds,
			senderId,
		);
		let sent = 0;
		let failed = 0;

		for (let offset = 0; offset < recipients.length; offset += CHUNK_SIZE) {
			const chunk = recipients.slice(offset, offset + CHUNK_SIZE);
			const result = await sendExpoChunk(
				chunk.map((recipient) => ({
					to: recipient.pushToken,
					sound: "default",
					title: parsed.title,
					body: parsed.body,
					data: {
						...parsed.data,
						screen:
							typeof parsed.data.screen === "string"
								? parsed.data.screen
								: "/news",
					},
					priority: parsed.isImportant ? "high" : "default",
					channelId: "default",
				})),
				Deno.env.get("EXPO_ACCESS_TOKEN") || null,
			);
			sent += result.sent;
			failed += result.failed;
		}

		return jsonResponse({
			recipients: recipients.length,
			sent,
			failed,
		});
	} catch (error) {
		console.error("[send-notification] Delivery failed", error);
		return jsonResponse({ error: "Notification delivery failed" }, 502);
	}
});
