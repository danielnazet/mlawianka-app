import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Avatar, Text } from "react-native-paper";
import { useNavigation } from "expo-router";
import { ChatConversation } from "../../components/chat/ChatConversation";
import { ChatInbox } from "../../components/chat/ChatInbox";
import { chatStyles as styles } from "../../components/chat/chatStyles";
import { useAuth } from "../../contexts/AuthContext";
import { useNotifications } from "../../contexts/NotificationContext";
import type { ActiveChat } from "../../types/chat";

export default function ChatScreen() {
	const navigation = useNavigation();
	const { user, profile } = useAuth();
	const { refreshUnreadChats, setActiveChatId } = useNotifications();
	const [activeChat, setActiveChat] = useState<ActiveChat | null>(null);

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

	const closeActiveChat = () => {
		setActiveChat(null);
		void refreshUnreadChats();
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

	return (
		<>
			<ChatInbox active={!activeChat} onOpenChat={setActiveChat} />
			{activeChat ? (
				<ChatConversation activeChat={activeChat} onClose={closeActiveChat} />
			) : null}
		</>
	);
}
