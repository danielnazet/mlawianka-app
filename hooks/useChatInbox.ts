import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useNotifications } from "../contexts/NotificationContext";
import {
	filterChatInbox,
	getChatInboxName,
	sortChatInbox,
	splitChatInbox,
} from "../lib/chat-inbox";
import { supabase } from "../lib/supabase";
import type { ActiveChat, ChatRole, InboxItem } from "../types/chat";

const roleLabels: Record<ChatRole, string> = {
	admin: "Administrator",
	coach: "Trener",
	parent: "Rodzic",
	player: "Zawodnik",
	fan: "Kibic",
	staff: "Sztab",
};

type UseChatInboxOptions = {
	enabled: boolean;
	onOpenChat: (chat: ActiveChat) => void;
};

export function useChatInbox({ enabled, onOpenChat }: UseChatInboxOptions) {
	const { markChatAsRead } = useNotifications();
	const [inbox, setInbox] = useState<InboxItem[]>([]);
	const [searchQuery, setSearchQuery] = useState("");
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [openingChatId, setOpeningChatId] = useState<string | null>(null);
	const [error, setError] = useState("");

	const loadInbox = useCallback(
		async (asRefresh = false) => {
			if (!enabled) {
				setLoading(false);
				return;
			}

			if (asRefresh) {
				setRefreshing(true);
			} else {
				setLoading(true);
			}
			setError("");

			try {
				const { data, error: inboxError } = await supabase.rpc("list_chat_inbox");
				if (inboxError) throw inboxError;
				setInbox(sortChatInbox((data ?? []) as InboxItem[]));
			} catch (loadError) {
				console.error("Error loading chat inbox:", loadError);
				setError("Nie udało się pobrać dostępnych rozmów.");
			} finally {
				setLoading(false);
				setRefreshing(false);
			}
		},
		[enabled],
	);

	useFocusEffect(
		useCallback(() => {
			if (enabled) {
				void loadInbox(true);
			}
		}, [enabled, loadInbox]),
	);

	const openChat = useCallback(
		async (item: InboxItem) => {
			const openingKey = item.contact_id ?? item.conversation_id ?? "staff";
			setOpeningChatId(openingKey);
			setError("");

			try {
				let conversationId = item.conversation_id;
				if (item.kind === "direct") {
					if (!item.contact_id) throw new Error("Brak identyfikatora kontaktu");
					const { data, error: conversationError } = await supabase.rpc(
						"get_or_create_direct_chat",
						{ p_other_user_id: item.contact_id },
					);
					if (conversationError) throw conversationError;
					conversationId = data as string | null;
				}
				if (!conversationId) throw new Error("Brak identyfikatora rozmowy");

				await markChatAsRead(conversationId);
				setSearchQuery("");
				onOpenChat({
					id: conversationId,
					kind: item.kind,
					title: item.kind === "staff" ? "Czat sztabu" : getChatInboxName(item),
					subtitle:
						item.kind === "staff"
							? "Administratorzy i trenerzy"
							: [roleLabels[item.role], item.team_name].filter(Boolean).join(" • "),
					contactId: item.contact_id ?? undefined,
				});
			} catch (openError) {
				console.error("Error opening chat:", openError);
				setError("Nie możesz otworzyć tej rozmowy lub wystąpił błąd.");
			} finally {
				setOpeningChatId(null);
			}
		},
		[markChatAsRead, onOpenChat],
	);

	const filteredInbox = useMemo(
		() => filterChatInbox(inbox, searchQuery),
		[inbox, searchQuery],
	);
	const groupedInbox = useMemo(
		() => splitChatInbox(filteredInbox),
		[filteredInbox],
	);

	return {
		...groupedInbox,
		noResults: filteredInbox.length === 0,
		searchQuery,
		setSearchQuery,
		loading,
		refreshing,
		refresh: () => loadInbox(true),
		openingChatId,
		openChat,
		error,
		clearError: () => setError(""),
	};
}
