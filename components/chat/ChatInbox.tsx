import React, { useCallback } from "react";
import {
	ActivityIndicator,
	RefreshControl,
	ScrollView,
	View,
} from "react-native";
import {
	Avatar,
	Card,
	IconButton,
	Snackbar,
	Text,
	TextInput,
} from "react-native-paper";
import { COLORS } from "../../css/colors";
import { useChatInbox } from "../../hooks/useChatInbox";
import { getChatInboxName } from "../../lib/chat-inbox";
import type { ActiveChat, ChatRole, InboxItem } from "../../types/chat";
import { chatStyles as styles } from "./chatStyles";

const roleLabels: Record<ChatRole, string> = {
	admin: "Administrator",
	coach: "Trener",
	parent: "Rodzic",
	player: "Zawodnik",
	fan: "Kibic",
	staff: "Sztab",
};

const formatInboxTime = (value: string | null) => {
	if (!value) return "";
	const date = new Date(value);
	const now = new Date();
	if (date.toDateString() === now.toDateString()) {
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

const getInitials = (item: InboxItem) =>
	`${item.first_name?.[0] ?? ""}${item.last_name?.[0] ?? ""}`.toUpperCase() ||
	"C";

type ChatInboxProps = {
	active: boolean;
	onOpenChat: (chat: ActiveChat) => void;
};

export function ChatInbox({ active, onOpenChat }: ChatInboxProps) {
	const {
		conversations,
		newContacts,
		noResults,
		searchQuery,
		setSearchQuery,
		loading,
		refreshing,
		refresh,
		openingChatId,
		openChat,
		error,
		clearError,
	} = useChatInbox({ enabled: active, onOpenChat });

	const renderInboxCard = useCallback(
		(item: InboxItem) => {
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
							<Avatar.Icon
								size={52}
								icon="account-group"
								style={styles.staffAvatar}
							/>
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
							<IconButton
								icon="chevron-right"
								iconColor={COLORS.textLight}
								size={20}
							/>
						)}
					</Card.Content>
				</Card>
			);
		},
		[openChat, openingChatId],
	);

	if (!active) return null;

	if (loading) {
		return (
			<View style={styles.centerContainer}>
				<ActivityIndicator size="large" color={COLORS.primary} />
			</View>
		);
	}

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
						onRefresh={() => void refresh()}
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
				onDismiss={clearError}
				duration={3500}
			>
				{error}
			</Snackbar>
		</View>
	);
}
