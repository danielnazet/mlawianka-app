import React, { useCallback } from "react";
import {
	ActivityIndicator,
	FlatList,
	KeyboardAvoidingView,
	Platform,
	TextInput as RNTextInput,
	TouchableOpacity,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Avatar, IconButton, Snackbar, Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../contexts/AuthContext";
import { COLORS } from "../../css/colors";
import { useChatConversation } from "../../hooks/useChatConversation";
import type { ActiveChat, ChatMessage } from "../../types/chat";
import { chatStyles as styles } from "./chatStyles";

type ChatConversationProps = {
	activeChat: ActiveChat;
	onClose: () => void;
};

export function ChatConversation({
	activeChat,
	onClose,
}: ChatConversationProps) {
	const insets = useSafeAreaInsets();
	const { user } = useAuth();
	const {
		messages,
		newMessageText,
		setNewMessageText,
		messagesLoading,
		olderMessagesLoading,
		hasMoreMessages,
		sending,
		error,
		clearError,
		flatListRef,
		loadOlderMessages,
		handleSendMessage,
		handleMessagesScroll,
		handleContentSizeChange,
	} = useChatConversation(activeChat);

	const renderMessage = useCallback(
		({ item }: { item: ChatMessage }) => {
			const isMine = item.sender_id === user?.id;

			return (
				<View
					style={[
						styles.messageBubble,
						isMine ? styles.ownMessage : styles.otherMessage,
					]}
				>
					{!isMine && activeChat.kind === "staff" ? (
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
		},
		[activeChat.kind, user?.id],
	);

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
				<IconButton icon="arrow-left" iconColor={COLORS.white} onPress={onClose} />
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
					onContentSizeChange={handleContentSizeChange}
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
									<Text style={styles.loadOlderText}>Załaduj wcześniejsze</Text>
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
						newMessageText.trim() ? styles.sendBtnActive : styles.sendBtnDisabled,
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
				onDismiss={clearError}
				duration={3500}
			>
				{error}
			</Snackbar>
		</KeyboardAvoidingView>
	);
}
