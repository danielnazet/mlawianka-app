import { useCallback, useEffect, useRef, useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { FlatList } from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { supabase } from "../lib/supabase";
import type { ActiveChat, ChatMessage } from "../types/chat";

const sortMessages = (messages: ChatMessage[]) =>
	[...messages].sort((left, right) => {
		const byTime =
			new Date(left.created_at).getTime() - new Date(right.created_at).getTime();
		if (byTime !== 0) return byTime;
		return Number(left.id) - Number(right.id);
	});

export function useChatConversation(activeChat: ActiveChat) {
	const { user } = useAuth();
	const { markChatAsRead } = useNotifications();
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [newMessageText, setNewMessageText] = useState("");
	const [messagesLoading, setMessagesLoading] = useState(false);
	const [olderMessagesLoading, setOlderMessagesLoading] = useState(false);
	const [hasMoreMessages, setHasMoreMessages] = useState(true);
	const [sending, setSending] = useState(false);
	const [error, setError] = useState("");
	const flatListRef = useRef<FlatList<ChatMessage>>(null);
	const isNearBottomRef = useRef(true);

	const fetchMessages = useCallback(async () => {
		setMessagesLoading(true);
		setError("");

		try {
			const { data, error: fetchError } = await supabase
				.from("chat_messages")
				.select("id, conversation_id, sender_id, sender_name, content, created_at")
				.eq("conversation_id", activeChat.id)
				.order("id", { ascending: false })
				.limit(50);

			if (fetchError) throw fetchError;
			const nextMessages = sortMessages((data ?? []) as ChatMessage[]);
			setMessages(nextMessages);
			setHasMoreMessages(nextMessages.length === 50);
			isNearBottomRef.current = true;
			try {
				await markChatAsRead(activeChat.id);
			} catch (readError) {
				console.error("Cannot mark fetched chat messages as read:", readError);
			}
		} catch (fetchError) {
			console.error("Error fetching messages:", fetchError);
			setError("Nie udało się pobrać wiadomości.");
		} finally {
			setMessagesLoading(false);
		}
	}, [activeChat.id, markChatAsRead]);

	useEffect(() => {
		const initialFetchTimer = setTimeout(() => void fetchMessages(), 0);
		const realtimeChannel = supabase
			.channel(`chat:${activeChat.id}`)
			.on(
				"postgres_changes",
				{
					event: "INSERT",
					schema: "public",
					table: "chat_messages",
					filter: `conversation_id=eq.${activeChat.id}`,
				},
				(payload) => {
					const incoming = payload.new as ChatMessage;
					setMessages((current) =>
						current.some(
							(message) => String(message.id) === String(incoming.id),
						)
							? current
							: sortMessages([...current, incoming]),
					);
					if (incoming.sender_id !== user?.id) {
						void markChatAsRead(activeChat.id).catch((readError) => {
							console.error("Cannot mark incoming chat message as read:", readError);
						});
					}
				},
			)
			.subscribe((status) => {
				if (status === "SUBSCRIBED") {
					void fetchMessages();
				} else if (status === "CHANNEL_ERROR") {
					setError("Połączenie czatu zostało przerwane.");
				}
			});

		return () => {
			clearTimeout(initialFetchTimer);
			void supabase.removeChannel(realtimeChannel);
		};
	}, [activeChat.id, fetchMessages, markChatAsRead, user?.id]);

	const loadOlderMessages = useCallback(async () => {
		if (olderMessagesLoading || !hasMoreMessages) return;
		const oldestMessage = messages[0];
		if (!oldestMessage) return;

		setOlderMessagesLoading(true);
		setError("");
		try {
			const { data, error: fetchError } = await supabase
				.from("chat_messages")
				.select("id, conversation_id, sender_id, sender_name, content, created_at")
				.eq("conversation_id", activeChat.id)
				.lt("id", oldestMessage.id)
				.order("id", { ascending: false })
				.limit(50);
			if (fetchError) throw fetchError;

			const older = sortMessages((data ?? []) as ChatMessage[]);
			setHasMoreMessages(older.length === 50);
			setMessages((current) => {
				const currentIds = new Set(current.map((message) => String(message.id)));
				return sortMessages([
					...older.filter((message) => !currentIds.has(String(message.id))),
					...current,
				]);
			});
		} catch (fetchError) {
			console.error("Error loading older messages:", fetchError);
			setError("Nie udało się pobrać starszych wiadomości.");
		} finally {
			setOlderMessagesLoading(false);
		}
	}, [activeChat.id, hasMoreMessages, messages, olderMessagesLoading]);

	const handleSendMessage = useCallback(async () => {
		const content = newMessageText.trim();
		if (!user || !content || sending) return;

		setSending(true);
		setNewMessageText("");
		setError("");

		try {
			const { data, error: insertError } = await supabase
				.from("chat_messages")
				.insert({
					conversation_id: activeChat.id,
					sender_id: user.id,
					content,
				})
				.select("id, conversation_id, sender_id, sender_name, content, created_at")
				.single();

			if (insertError) throw insertError;
			const inserted = data as ChatMessage;
			setMessages((current) =>
				current.some((message) => String(message.id) === String(inserted.id))
					? current
					: sortMessages([...current, inserted]),
			);
			void markChatAsRead(activeChat.id).catch((readError) => {
				console.error("Cannot refresh read state after sending:", readError);
			});
			isNearBottomRef.current = true;
			requestAnimationFrame(() =>
				flatListRef.current?.scrollToEnd({ animated: true }),
			);
		} catch (sendError) {
			console.error("Error sending message:", sendError);
			setNewMessageText(content);
			setError("Nie udało się wysłać wiadomości.");
		} finally {
			setSending(false);
		}
	}, [activeChat.id, markChatAsRead, newMessageText, sending, user]);

	const handleMessagesScroll = useCallback(
		(event: NativeSyntheticEvent<NativeScrollEvent>) => {
			const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
			isNearBottomRef.current =
				contentOffset.y + layoutMeasurement.height >= contentSize.height - 80;
		},
		[],
	);

	const handleContentSizeChange = useCallback(() => {
		if (isNearBottomRef.current) {
			flatListRef.current?.scrollToEnd({ animated: false });
		}
	}, []);

	return {
		messages,
		newMessageText,
		setNewMessageText,
		messagesLoading,
		olderMessagesLoading,
		hasMoreMessages,
		sending,
		error,
		clearError: () => setError(""),
		flatListRef,
		loadOlderMessages,
		handleSendMessage,
		handleMessagesScroll,
		handleContentSizeChange,
	};
}
