import React, { useCallback, useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	FlatList,
	KeyboardAvoidingView,
	NativeScrollEvent,
	NativeSyntheticEvent,
	Platform,
	RefreshControl,
	ScrollView,
	StyleSheet,
	TextInput as RNTextInput,
	TouchableOpacity,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
	Avatar,
	Card,
	IconButton,
	Snackbar,
	Text,
	TextInput,
} from "react-native-paper";
import { useFocusEffect, useNavigation } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";
import { useNotifications } from "../../contexts/NotificationContext";
import {
	ChatInboxItem,
	filterChatInbox,
	getChatInboxName,
	sortChatInbox,
	splitChatInbox,
} from "../../lib/chat-inbox";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";

type ActiveChat = {
	id: string;
	kind: "direct" | "staff";
	title: string;
	subtitle?: string;
	contactId?: string;
};

type ChatMessage = {
	id: number | string;
	conversation_id: string;
	sender_id: string;
	sender_name: string;
	content: string;
	created_at: string;
};

const roleLabels: Record<ChatInboxItem["role"], string> = {
	admin: "Administrator",
	coach: "Trener",
	parent: "Rodzic",
	player: "Zawodnik",
	fan: "Kibic",
	staff: "Sztab",
};

const sortMessages = (messages: ChatMessage[]) =>
	[...messages].sort((left, right) => {
		const byTime =
			new Date(left.created_at).getTime() - new Date(right.created_at).getTime();
		if (byTime !== 0) return byTime;
		return Number(left.id) - Number(right.id);
	});

const formatInboxTime = (value: string | null) => {
	if (!value) return "";
	const date = new Date(value);
	const now = new Date();
	const isToday = date.toDateString() === now.toDateString();
	if (isToday) {
		return date.toLocaleTimeString("pl-PL", {
			hour: "2-digit",
			minute: "2-digit",
		});
	}

	return date.toLocaleDateString("pl-PL", {
		day: "numeric",
		month: "short",
	});
};

const getInitials = (item: ChatInboxItem) =>
	`${item.first_name?.[0] ?? ""}${item.last_name?.[0] ?? ""}`.toUpperCase() || "C";

export default function ChatScreen() {
	const navigation = useNavigation();
	const insets = useSafeAreaInsets();
	const { user, profile } = useAuth();
	const { markChatAsRead, refreshUnreadChats, setActiveChatId } =
		useNotifications();
	const [inbox, setInbox] = useState<ChatInboxItem[]>([]);
	const [activeChat, setActiveChat] = useState<ActiveChat | null>(null);
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [newMessageText, setNewMessageText] = useState("");
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [openingChatId, setOpeningChatId] = useState<string | null>(null);
	const [messagesLoading, setMessagesLoading] = useState(false);
	const [olderMessagesLoading, setOlderMessagesLoading] = useState(false);
	const [hasMoreMessages, setHasMoreMessages] = useState(true);
	const [sending, setSending] = useState(false);
	const [error, setError] = useState("");
	const [searchQuery, setSearchQuery] = useState("");

	const flatListRef = useRef<FlatList<ChatMessage>>(null);
	const isNearBottomRef = useRef(true);

	useEffect(() => {
		navigation.setOptions({
			headerShown: !activeChat,
			tabBarStyle: { display: activeChat ? "none" : "flex" },
		});
	}, [activeChat, navigation]);

	useEffect(() => {
		setActiveChatId(activeChat?.id ?? null);
		return () => setActiveChatId(null);
	}, [activeChat, setActiveChatId]);

	const loadInbox = useCallback(async (asRefresh = false) => {
		if (!user || !profile) {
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
			setInbox(sortChatInbox((data ?? []) as ChatInboxItem[]));
		} catch (loadError) {
			console.error("Error loading chat inbox:", loadError);
			setError("Nie udało się pobrać dostępnych rozmów.");
		} finally {
			setLoading(false);
			setRefreshing(false);
		}
	}, [profile, user]);

	useFocusEffect(
		useCallback(() => {
			if (!activeChat) {
				void loadInbox(true);
			}
		}, [activeChat, loadInbox]),
	);

	const openChat = async (item: ChatInboxItem) => {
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
			setMessages([]);
			setHasMoreMessages(true);
			setActiveChat({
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
	};

	const fetchMessages = useCallback(async () => {
		if (!activeChat) return;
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
	}, [activeChat, markChatAsRead]);

	useEffect(() => {
		if (!activeChat) return;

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
	}, [activeChat, fetchMessages, markChatAsRead, user?.id]);

	const loadOlderMessages = async () => {
		if (!activeChat || olderMessagesLoading || !hasMoreMessages) return;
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
	};

	const handleSendMessage = async () => {
		const content = newMessageText.trim();
		if (!user || !activeChat || !content || sending) return;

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
	};

	const closeActiveChat = () => {
		setActiveChat(null);
		setMessages([]);
		setSearchQuery("");
		void refreshUnreadChats();
		void loadInbox(true);
	};

	const renderMessage = ({ item }: { item: ChatMessage }) => {
		const isMine = item.sender_id === user?.id;

		return (
			<View
				style={[
					styles.messageBubble,
					isMine ? styles.ownMessage : styles.otherMessage,
				]}
			>
				{!isMine && activeChat?.kind === "staff" ? (
					<Text style={styles.messageSender}>
						{item.sender_name || "Użytkownik"}
					</Text>
				) : null}
				<Text style={[styles.messageText, isMine && styles.ownMessageText]}>
					{item.content}
				</Text>
				<Text style={[styles.messageTime, isMine && styles.ownMessageTime]}>
					{new Date(item.created_at).toLocaleTimeString("pl-PL", {
						hour: "2-digit",
						minute: "2-digit",
					})}
				</Text>
			</View>
		);
	};

	const handleMessagesScroll = (
		event: NativeSyntheticEvent<NativeScrollEvent>,
	) => {
		const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
		isNearBottomRef.current =
			contentOffset.y + layoutMeasurement.height >= contentSize.height - 80;
	};

	const renderInboxCard = (item: ChatInboxItem) => {
		const key = item.contact_id ?? item.conversation_id ?? "staff";
		const opening = openingChatId === key;
		const isUnread = item.unread_count > 0;
		const subtitle =
			item.kind === "staff"
				? item.team_name
				: [roleLabels[item.role], item.team_name].filter(Boolean).join(" • ");

		return (
			<Card
				key={key}
				style={[styles.inboxCard, isUnread && styles.unreadCard]}
				onPress={() => void openChat(item)}
				disabled={openingChatId !== null}
			>
				<Card.Content style={styles.inboxCardContent}>
					{item.kind === "staff" ? (
						<Avatar.Icon size={52} icon="account-group" style={styles.staffAvatar} />
					) : item.avatar_url ? (
						<Avatar.Image
							size={52}
							source={{ uri: item.avatar_url }}
							style={styles.avatar}
						/>
					) : (
						<Avatar.Text
							size={52}
							label={getInitials(item)}
							style={styles.avatar}
							labelStyle={styles.avatarLabel}
						/>
					)}
					<View style={styles.inboxCopy}>
						<View style={styles.inboxTitleRow}>
							<Text
								style={[styles.inboxName, isUnread && styles.unreadName]}
								numberOfLines={1}
							>
								{item.kind === "staff" ? "Czat sztabu" : getChatInboxName(item)}
							</Text>
							<Text style={styles.inboxTime}>
								{formatInboxTime(item.last_message_at)}
							</Text>
						</View>
						<Text style={styles.inboxRole} numberOfLines={1}>
							{subtitle}
						</Text>
						<Text
							style={[styles.inboxPreview, isUnread && styles.unreadPreview]}
							numberOfLines={1}
						>
							{item.last_message ?? "Rozpocznij rozmowę"}
						</Text>
					</View>
					{opening ? (
						<ActivityIndicator color={COLORS.primary} />
					) : isUnread ? (
						<View style={styles.badgeContainer}>
							<Text style={styles.badgeText}>{item.unread_count}</Text>
						</View>
					) : (
						<IconButton icon="chevron-right" iconColor={COLORS.textLight} size={20} />
					)}
				</Card.Content>
			</Card>
		);
	};

	if (!user || !profile) {
		return (
			<View style={styles.centerContainer}>
				<Avatar.Icon size={64} icon="chat-lock" style={styles.emptyAvatar} />
				<Text style={styles.emptyTitle}>Zaloguj się, aby korzystać z czatu</Text>
				<Text style={styles.emptyText}>
					Rozmowy akademii są dostępne tylko dla użytkowników z kontem.
				</Text>
			</View>
		);
	}

	if (loading) {
		return (
			<View style={styles.centerContainer}>
				<ActivityIndicator size="large" color={COLORS.primary} />
			</View>
		);
	}

	if (activeChat) {
		return (
			<KeyboardAvoidingView
				behavior={Platform.OS === "ios" ? "padding" : undefined}
				style={styles.container}
			>
				<LinearGradient
					colors={[COLORS.primaryDark, COLORS.primary]}
					start={{ x: 0, y: 0.5 }}
					end={{ x: 1, y: 0.5 }}
					style={[styles.chatHeader, { paddingTop: Math.max(insets.top, 12) }]}
				>
					<IconButton
						icon="arrow-left"
						iconColor={COLORS.white}
						onPress={closeActiveChat}
					/>
					<View style={styles.chatHeaderCopy}>
						<Text style={styles.chatHeaderTitle} numberOfLines={1}>
							{activeChat.title}
						</Text>
						{activeChat.subtitle ? (
							<Text style={styles.chatHeaderSubtitle}>{activeChat.subtitle}</Text>
						) : null}
					</View>
				</LinearGradient>

				{messagesLoading && messages.length === 0 ? (
					<View style={styles.centerContainer}>
						<ActivityIndicator color={COLORS.primary} />
					</View>
				) : (
					<FlatList
						ref={flatListRef}
						data={messages}
						renderItem={renderMessage}
						keyExtractor={(item) => String(item.id)}
						contentContainerStyle={styles.messagesList}
						onScroll={handleMessagesScroll}
						scrollEventThrottle={16}
						onContentSizeChange={() => {
							if (isNearBottomRef.current) {
								flatListRef.current?.scrollToEnd({ animated: false });
							}
						}}
						keyboardShouldPersistTaps="handled"
						maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
						ListHeaderComponent={
							hasMoreMessages && messages.length > 0 ? (
								<TouchableOpacity
									style={styles.loadOlderButton}
									onPress={() => void loadOlderMessages()}
									disabled={olderMessagesLoading}
								>
									{olderMessagesLoading ? (
										<ActivityIndicator color={COLORS.primary} size="small" />
									) : (
										<Text style={styles.loadOlderText}>
											Załaduj wcześniejsze
										</Text>
									)}
								</TouchableOpacity>
							) : undefined
						}
						ListEmptyComponent={
							<View style={styles.emptyMessages}>
								<Avatar.Icon
									size={56}
									icon="message-outline"
									style={styles.emptyAvatar}
								/>
								<Text style={styles.emptyTitle}>Zacznij rozmowę</Text>
								<Text style={styles.emptyText}>Napisz pierwszą wiadomość.</Text>
							</View>
						}
					/>
				)}

				<View
					style={[
						styles.inputBarContainer,
						{ paddingBottom: Math.max(insets.bottom, 12) },
					]}
				>
					<View style={styles.inputInnerWrapper}>
						<RNTextInput
							value={newMessageText}
							onChangeText={setNewMessageText}
							placeholder="Napisz wiadomość…"
							placeholderTextColor="#94a3b8"
							style={styles.chatTextInput}
							multiline
							maxLength={2000}
						/>
					</View>
					<TouchableOpacity
						activeOpacity={0.8}
						onPress={() => void handleSendMessage()}
						disabled={!newMessageText.trim() || sending}
						style={[
							styles.sendBtn,
							newMessageText.trim()
								? styles.sendBtnActive
								: styles.sendBtnDisabled,
						]}
					>
						{sending ? (
							<ActivityIndicator size="small" color={COLORS.white} />
						) : (
							<Ionicons
								name="send"
								size={19}
								color={newMessageText.trim() ? COLORS.white : "#94a3b8"}
								style={{ marginLeft: 2 }}
							/>
						)}
					</TouchableOpacity>
				</View>

				<Snackbar
					visible={Boolean(error)}
					onDismiss={() => setError("")}
					duration={3500}
				>
					{error}
				</Snackbar>
			</KeyboardAvoidingView>
		);
	}

	const filteredInbox = filterChatInbox(inbox, searchQuery);
	const { conversations, newContacts } = splitChatInbox(filteredInbox);
	const noResults = filteredInbox.length === 0;

	return (
		<View style={styles.container}>
			<View style={styles.searchBarContainer}>
				<TextInput
					value={searchQuery}
					onChangeText={setSearchQuery}
					placeholder="Szukaj rozmowy lub kontaktu…"
					mode="outlined"
					outlineColor={COLORS.border}
					activeOutlineColor={COLORS.primary}
					textColor={COLORS.textDark}
					style={styles.searchBar}
					contentStyle={styles.searchBarInput}
					outlineStyle={styles.searchBarOutline}
					left={<TextInput.Icon icon="magnify" color={COLORS.textLight} />}
					right={
						searchQuery ? (
							<TextInput.Icon
								icon="close"
								color={COLORS.textLight}
								onPress={() => setSearchQuery("")}
							/>
						) : null
					}
				/>
			</View>

			<ScrollView
				contentContainerStyle={styles.scrollContainer}
				keyboardShouldPersistTaps="handled"
				refreshControl={
					<RefreshControl
						refreshing={refreshing}
						onRefresh={() => void loadInbox(true)}
						colors={[COLORS.primary]}
					/>
				}
			>
				<View style={styles.intro}>
					<Text style={styles.listTitle}>Wiadomości</Text>
					<Text style={styles.listSubtitle}>
						Ostatnie rozmowy, nieprzeczytane wiadomości i dozwolone kontakty.
					</Text>
				</View>

				{noResults ? (
					<View style={styles.emptyContacts}>
						<Avatar.Icon
							size={56}
							icon="account-search-outline"
							style={styles.emptyAvatar}
						/>
						<Text style={styles.emptyTitle}>
							{searchQuery ? "Brak wyników" : "Brak dostępnych rozmów"}
						</Text>
						<Text style={styles.emptyText}>
							{searchQuery
								? `Nie znaleziono rozmowy ani kontaktu dla „${searchQuery}”.`
								: "Lista pojawia się wyłącznie dla dozwolonych kont akademii."}
						</Text>
					</View>
				) : (
					<>
						{conversations.length > 0 ? (
							<View>
								<Text style={styles.sectionTitle}>Rozmowy</Text>
								{conversations.map(renderInboxCard)}
							</View>
						) : null}
						{newContacts.length > 0 ? (
							<View>
								<Text style={styles.sectionTitle}>Nowa rozmowa</Text>
								{newContacts.map(renderInboxCard)}
							</View>
						) : null}
					</>
				)}
			</ScrollView>

			<Snackbar
				visible={Boolean(error)}
				onDismiss={() => setError("")}
				duration={3500}
			>
				{error}
			</Snackbar>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: COLORS.background },
	searchBarContainer: {
		paddingHorizontal: 16,
		paddingTop: 12,
		paddingBottom: 12,
		backgroundColor: COLORS.white,
		borderBottomWidth: 1,
		borderBottomColor: "#f1f5f9",
	},
	searchBar: { backgroundColor: COLORS.background, height: 44 },
	searchBarInput: {
		fontSize: 14,
		fontFamily: FONTS.regular,
	},
	searchBarOutline: { borderRadius: 22 },
	centerContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: 32,
		backgroundColor: COLORS.background,
	},
	scrollContainer: { padding: 16, paddingBottom: 32 },
	intro: { marginBottom: 8 },
	listTitle: {
		color: COLORS.textDark,
		fontSize: 24,
		fontFamily: FONTS.extraBold,
	},
	listSubtitle: {
		color: COLORS.textLight,
		fontSize: 14,
		lineHeight: 20,
		marginTop: 4,
		fontFamily: FONTS.regular,
	},
	sectionTitle: {
		color: COLORS.textDark,
		fontSize: 13,
		fontFamily: FONTS.extraBold,
		letterSpacing: 0.6,
		marginBottom: 10,
		marginTop: 22,
		textTransform: "uppercase",
	},
	inboxCard: {
		backgroundColor: COLORS.white,
		borderColor: COLORS.border,
		borderRadius: 18,
		borderWidth: 1,
		marginBottom: 10,
	},
	unreadCard: {
		borderColor: COLORS.primaryLight,
		backgroundColor: "#f8fbff",
	},
	inboxCardContent: {
		alignItems: "center",
		flexDirection: "row",
		paddingVertical: 12,
		paddingLeft: 4,
	},
	inboxCopy: { flex: 1, marginLeft: 13 },
	inboxTitleRow: { alignItems: "center", flexDirection: "row", gap: 8 },
	avatar: { backgroundColor: COLORS.primary },
	avatarLabel: {
		color: COLORS.white,
		fontSize: 16,
		fontFamily: FONTS.bold,
	},
	staffAvatar: { backgroundColor: COLORS.primary },
	inboxName: {
		color: COLORS.textDark,
		flex: 1,
		fontSize: 16,
		fontFamily: FONTS.bold,
	},
	unreadName: { fontFamily: FONTS.extraBold },
	inboxTime: {
		color: COLORS.textLight,
		fontSize: 11,
		fontFamily: FONTS.regular,
	},
	inboxRole: {
		color: COLORS.textLight,
		fontSize: 12,
		marginTop: 2,
		fontFamily: FONTS.regular,
	},
	inboxPreview: {
		color: "#64748b",
		fontSize: 13,
		marginTop: 5,
		fontFamily: FONTS.regular,
	},
	unreadPreview: { color: COLORS.textDark, fontFamily: FONTS.bold },
	emptyContacts: {
		alignItems: "center",
		backgroundColor: COLORS.white,
		borderColor: COLORS.border,
		borderRadius: 16,
		borderWidth: 1,
		padding: 28,
		marginTop: 20,
	},
	emptyMessages: {
		alignItems: "center",
		flex: 1,
		justifyContent: "center",
		padding: 32,
	},
	emptyAvatar: { backgroundColor: COLORS.primaryLight },
	emptyTitle: {
		color: COLORS.textDark,
		fontSize: 17,
		fontFamily: FONTS.bold,
		marginTop: 12,
		textAlign: "center",
	},
	emptyText: {
		color: COLORS.textLight,
		fontSize: 14,
		lineHeight: 20,
		marginTop: 5,
		fontFamily: FONTS.regular,
		textAlign: "center",
	},
	chatHeader: {
		alignItems: "center",
		backgroundColor: COLORS.primary,
		flexDirection: "row",
		minHeight: 64,
		paddingRight: 16,
	},
	chatHeaderCopy: { flex: 1 },
	chatHeaderTitle: {
		color: COLORS.white,
		fontSize: 17,
		fontFamily: FONTS.extraBold,
	},
	chatHeaderSubtitle: {
		color: "#dbeafe",
		fontSize: 12,
		marginTop: 2,
		fontFamily: FONTS.regular,
	},
	messagesList: { flexGrow: 1, paddingHorizontal: 14, paddingVertical: 18 },
	loadOlderButton: {
		alignSelf: "center",
		backgroundColor: COLORS.white,
		borderColor: COLORS.border,
		borderRadius: 18,
		borderWidth: 1,
		marginBottom: 12,
		minHeight: 34,
		minWidth: 150,
		paddingHorizontal: 16,
		paddingVertical: 8,
	},
	loadOlderText: {
		color: COLORS.primary,
		fontFamily: FONTS.bold,
		fontSize: 12,
		textAlign: "center",
	},
	messageBubble: {
		alignSelf: "flex-start",
		backgroundColor: COLORS.white,
		borderColor: COLORS.border,
		borderRadius: 18,
		borderBottomLeftRadius: 5,
		borderWidth: 1,
		marginVertical: 4,
		maxWidth: "82%",
		paddingHorizontal: 13,
		paddingVertical: 9,
	},
	ownMessage: {
		alignSelf: "flex-end",
		backgroundColor: COLORS.primary,
		borderBottomLeftRadius: 18,
		borderBottomRightRadius: 5,
		borderColor: COLORS.primary,
	},
	otherMessage: {},
	messageSender: {
		color: COLORS.primary,
		fontSize: 11,
		fontFamily: FONTS.bold,
		marginBottom: 3,
	},
	messageText: {
		color: COLORS.textDark,
		fontSize: 15,
		lineHeight: 20,
		fontFamily: FONTS.regular,
	},
	ownMessageText: { color: COLORS.white },
	messageTime: {
		alignSelf: "flex-end",
		color: COLORS.textLight,
		fontSize: 10,
		marginTop: 4,
		fontFamily: FONTS.regular,
	},
	ownMessageTime: { color: "#bfdbfe" },
	inputBarContainer: {
		backgroundColor: COLORS.white,
		borderTopColor: "#e2e8f0",
		borderTopWidth: 1,
		flexDirection: "row",
		alignItems: "flex-end",
		paddingHorizontal: 12,
		paddingTop: 10,
		shadowColor: "#000",
		shadowOffset: { width: 0, height: -3 },
		shadowOpacity: 0.05,
		shadowRadius: 6,
		elevation: 6,
		gap: 8,
	},
	inputInnerWrapper: {
		flex: 1,
		backgroundColor: "#f8fafc",
		borderColor: "#e2e8f0",
		borderWidth: 1,
		borderRadius: 22,
		paddingHorizontal: 14,
		paddingVertical: Platform.OS === "ios" ? 8 : 4,
		minHeight: 44,
		maxHeight: 120,
		justifyContent: "center",
	},
	chatTextInput: {
		color: COLORS.textDark,
		fontFamily: FONTS.regular,
		fontSize: 15,
		lineHeight: 20,
		paddingTop: 0,
		paddingBottom: 0,
		margin: 0,
	},
	sendBtn: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
	},
	sendBtnActive: {
		backgroundColor: COLORS.primary,
		shadowColor: COLORS.primary,
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.35,
		shadowRadius: 4,
		elevation: 3,
	},
	sendBtnDisabled: { backgroundColor: "#f1f5f9" },
	badgeContainer: {
		backgroundColor: COLORS.primary,
		minWidth: 22,
		height: 22,
		borderRadius: 11,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 6,
		marginRight: 4,
	},
	badgeText: {
		color: COLORS.white,
		fontSize: 11,
		fontFamily: FONTS.bold,
	},
});
