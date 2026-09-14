import { supabase } from "./supabase";

interface SendPushOptions {
	title: string;
	body: string;
	data?: Record<string, any>;
	targetTeamIds?: number[] | null;
	isImportant?: boolean;
}

/**
 * Wysyła powiadomienie Push do urządzeń użytkowników za pośrednictwem oficjalnego Expo Push API.
 * Filtruje użytkowników po tokenach push zarejestrowanych w tabeli `profiles.push_token`.
 */
export async function sendExpoPushNotification({
	title,
	body,
	data = {},
	targetTeamIds,
	isImportant = false,
}: SendPushOptions): Promise<void> {
	try {
		// 1. Pobieramy profile posiadające zarejestrowany token push
		const { data: profiles, error } = await supabase
			.from("profiles")
			.select("id, push_token, role, team_id")
			.not("push_token", "is", null);

		if (error || !profiles || profiles.length === 0) {
			console.log("[Push Notification] Brak profili z tokenem push lub błąd:", error);
			return;
		}

		// 2. Filtrujemy tokeny odbiorców
		const targetTokens: string[] = [];

		profiles.forEach((p) => {
			if (!p.push_token || typeof p.push_token !== "string") return;
			// Token Expo zaczyna się od ExponentPushToken[...]
			if (!p.push_token.startsWith("ExponentPushToken")) return;

			if (!targetTeamIds || targetTeamIds.length === 0) {
				// Komunikat ogólny (dla wszystkich)
				targetTokens.push(p.push_token);
			} else {
				// Komunikat drużynowy: wysyłamy do członków wskazanych drużyn LUB sztabu (admin/trener)
				const isStaff = p.role === "admin" || p.role === "coach";
				const isTargetTeam = p.team_id && targetTeamIds.includes(p.team_id);
				if (isStaff || isTargetTeam) {
					targetTokens.push(p.push_token);
				}
			}
		});

		if (targetTokens.length === 0) {
			console.log("[Push Notification] Brak pasujących tokenów dla podanych kryteriów.");
			return;
		}

		// 3. Usuwamy duplikaty tokenów
		const uniqueTokens = Array.from(new Set(targetTokens));

		// 4. Budujemy wiadomości do Expo Push Service
		const messages = uniqueTokens.map((token) => ({
			to: token,
			sound: "default",
			title,
			body,
			data: { ...data, screen: data.screen || "/news" },
			priority: isImportant ? "high" : "default",
			channelId: "default",
		}));

		// 5. Wysyłamy w paczkach po 100 zgodnie ze specyfikacją Expo API
		const CHUNK_SIZE = 100;
		for (let i = 0; i < messages.length; i += CHUNK_SIZE) {
			const chunk = messages.slice(i, i + CHUNK_SIZE);
			await fetch("https://exp.host/--/api/v2/push/send", {
				method: "POST",
				headers: {
					Accept: "application/json",
					"Accept-encoding": "gzip, deflate",
					"Content-Type": "application/json",
				},
				body: JSON.stringify(chunk),
			});
		}

		console.log(`[Push Notification] Wysłano powiadomienie do ${uniqueTokens.length} urządzeń.`);
	} catch (err) {
		console.warn("[Push Notification] Błąd podczas wysyłania powiadomienia:", err);
	}
}
