import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Platform, Animated, View, StyleSheet, Text, TouchableOpacity, AppState, AppStateStatus } from "react-native";
import * as Notifications from "expo-notifications";
import * as Haptics from "expo-haptics";
import { AndroidImportance } from "expo-notifications";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, usePathname } from "expo-router";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";
import { COLORS } from "../css/colors";
import { FONTS } from "../css/fonts";
import { isAudienceForTeams } from "../lib/notification-audience";
import {
	disablePushNotifications,
	registerEnabledPushToken,
} from "../lib/notification-preferences";

try {
	Notifications.setNotificationHandler({
		handleNotification: async () => ({
			shouldShowAlert: true,
			shouldPlaySound: true,
			shouldSetBadge: true,
			shouldShowBanner: true,
			shouldShowList: true,
		}),
	});
} catch (e) {
	console.warn("Error setting notification handler:", e);
}

interface NotificationContextProps {

	showLocalToast: (title: string, body: string, icon: string, targetScreen: string) => void;
	unreadChatsCount: number;
	unreadAnnouncementsCount: number;
	refreshUnreadChats: () => Promise<void>;
	markChatAsRead: (conversationId: string) => Promise<void>;
	setActiveChatId: (chatId: string | null) => void;
}

const NotificationContext = createContext<NotificationContextProps | undefined>(undefined);

export const useNotifications = () => {
	const context = useContext(NotificationContext);
	if (!context) {
		throw new Error("useNotifications must be used within a NotificationProvider");
	}
	return context;
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const { user, profile } = useAuth();
	const insets = useSafeAreaInsets();

	// Stan banneru powiadomienia w pierwszym planie
	const [toastTitle, setToastTitle] = useState("");
	const [toastBody, setToastBody] = useState("");
	const [toastIcon, setToastIcon] = useState("bell");
	const [toastRoute, setToastRoute] = useState("");
	const [toastVisible, setToastVisible] = useState(false);

	const [slideAnim] = useState(() => new Animated.Value(-120));
	const toastTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

	const [appState, setAppState] = useState(AppState.currentState);

	// Liczniki nieprzeczytanych powiadomień wewnątrz aplikacji
	const [unreadAnnouncementsCount, setUnreadAnnouncementsCount] = useState(0);
	const [unreadChatsCount, setUnreadChatsCount] = useState(0);
	const [chatConversationIds, setChatConversationIds] = useState<string[]>([]);
	const [activeChatId, setActiveChatId] = useState<string | null>(null);
	const [reachableTeamIds, setReachableTeamIds] = useState<number[]>([]);
	const pathname = usePathname();

	const refreshUnreadChats = useCallback(async () => {
		if (!user) {
			setUnreadChatsCount(0);
			setChatConversationIds([]);
			return;
		}

		const { data, error } = await supabase.rpc("list_chat_inbox");
		if (error) {
			console.error("Cannot refresh chat unread count:", error);
			return;
		}

		const inbox = (data ?? []) as {
			conversation_id: string | null;
			unread_count: number;
		}[];
		const nextUnreadCount = inbox.reduce(
			(total, item) => total + (item.unread_count ?? 0),
			0,
		);
		setUnreadChatsCount(nextUnreadCount);
		setChatConversationIds(
			[...new Set(
				inbox
					.map((item) => item.conversation_id)
					.filter((id): id is string => Boolean(id)),
			)],
		);

		if (Platform.OS !== "web") {
			await Notifications.setBadgeCountAsync(nextUnreadCount);
		}
	}, [user]);

	const markChatAsRead = useCallback(async (conversationId: string) => {
		const { error } = await supabase.rpc("mark_chat_read", {
			p_conversation_id: conversationId,
		});
		if (error) {
			console.error("Cannot mark chat as read:", error);
			throw error;
		}
		await refreshUnreadChats();
	}, [refreshUnreadChats]);

	useEffect(() => {
		const timer = setTimeout(() => void refreshUnreadChats(), 0);
		return () => clearTimeout(timer);
	}, [refreshUnreadChats]);

	// Zerowanie liczników ogłoszeń w zależności od aktywnego ekranu
	useEffect(() => {
		if (pathname === "/news") {
			const timer = setTimeout(() => setUnreadAnnouncementsCount(0), 0);
			return () => clearTimeout(timer);
		}
		return undefined;
	}, [pathname]);

	// Rejestracja powiadomień Push i tokenu w Supabase
	useEffect(() => {
		const registerPushNotifications = async () => {
			if (Platform.OS === "web" || !user || !profile) return;

			try {
				if (Platform.OS === "android") {
					await Notifications.setNotificationChannelAsync("default", {
						name: "Domyślne",
						importance: AndroidImportance.MAX,
						vibrationPattern: [0, 250, 250, 250],
						lightColor: "#1d4ed8",
					});
				}

				if (profile.push_notifications_enabled === false) {
					await disablePushNotifications();
					return;
				}

				const registration = await registerEnabledPushToken();
				if (registration === "registered") {
					console.log("Registered Expo Push Token for user:", user.id);
				} else if (registration === "permission-denied") {
					console.warn(
						"[Push Notification] System permission is unavailable; token cleared.",
					);
				}
			} catch (err) {
				console.error("Failed to register push token:", err);
			}
		};

		void registerPushNotifications();
	}, [profile, user]);

	useEffect(() => {
		const loadReachableTeams = async () => {
			if (!user || !profile) {
				setReachableTeamIds([]);
				return;
			}

			try {
				if (profile.role === "admin") {
					setReachableTeamIds([]);
					return;
				}

				const teamIds = new Set<number>();
				if (
					(profile.role === "player" || profile.role === "coach") &&
					profile.team_id
				) {
					teamIds.add(profile.team_id);
				}

				if (profile.role === "coach") {
					const { data, error } = await supabase
						.from("teams")
						.select("id")
						.eq("coach_id", user.id);
					if (error) throw error;
					(data ?? []).forEach((team) => teamIds.add(team.id));
				}

				if (profile.role === "parent") {
					const { data: relations, error: relationsError } =
						await supabase
							.from("parent_children")
							.select("child_id")
							.eq("parent_id", user.id);
					if (relationsError) throw relationsError;
					const childIds = [
						...new Set(
							(relations ?? []).map((relation) => relation.child_id),
						),
					];
					if (childIds.length > 0) {
						const { data: children, error: childrenError } =
							await supabase
								.from("profiles")
								.select("team_id")
								.in("id", childIds);
						if (childrenError) throw childrenError;
						(children ?? []).forEach((child) => {
							if (child.team_id !== null) teamIds.add(child.team_id);
						});
					}
				}

				setReachableTeamIds([...teamIds]);
			} catch (error) {
				console.error(
					"[Push Notification] Cannot load notification audiences:",
					error,
				);
				setReachableTeamIds([]);
			}
		};

		void loadReachableTeams();
	}, [profile, user]);




	// Obsługa odznak ikony aplikacji (Badge count) przy przechodzeniu w tło
	useEffect(() => {
		const handleAppStateChange = async (nextAppState: AppStateStatus) => {
			if (appState?.match(/inactive|background/) && nextAppState === "active") {
				await refreshUnreadChats();
			}
			setAppState(nextAppState);
		};

		const subscription = AppState.addEventListener("change", handleAppStateChange);
		return () => subscription.remove();
	}, [appState, refreshUnreadChats]);

	const hideLocalToast = useCallback(() => {
		Animated.timing(slideAnim, {
			toValue: -120,
			duration: 200,
			useNativeDriver: true,
		}).start(() => setToastVisible(false));
	}, [slideAnim]);

	// Wyświetlanie ładnego in-app toastu w kolorystyce GKS Strzegowo
	const showLocalToast = useCallback((title: string, body: string, icon: string, targetScreen: string) => {
		// Przerwij poprzednie odliczanie czasu zniknięcia
		if (toastTimeout.current) clearTimeout(toastTimeout.current);

		setToastTitle(title);
		setToastBody(body);
		setToastIcon(icon);
		setToastRoute(targetScreen);
		setToastVisible(true);

		// Dźwięk wibracji haptycznej przy powiadomieniu
		void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

		// Wsuwanie z góry
		Animated.spring(slideAnim, {
			toValue: insets.top + 10,
			useNativeDriver: true,
			bounciness: 8,
			speed: 12,
		}).start();

		// Ukryj powiadomienie automatycznie po 4.5 sekundy
		toastTimeout.current = setTimeout(() => {
			hideLocalToast();
		}, 4500);
	}, [hideLocalToast, insets.top, slideAnim]);

	const handleToastPress = () => {
		hideLocalToast();
		if (toastRoute) {
			router.push(toastRoute as any);
		}
	};

	// Supabase Realtime nasłuchiwanie w tle zmian w bazie danych
	useEffect(() => {
		if (!user) return;

		const channel = supabase.channel("realtime-notifications-channel");

		// 1. Uruchomienie nasłuchu nowych aktualności (News)
		channel.on(
			"postgres_changes",
			{ event: "INSERT", schema: "public", table: "news" },
			(payload) => {
				const newPost = payload.new as any;
				if (
					!isAudienceForTeams(
						newPost,
						reachableTeamIds,
						profile?.role === "admin",
					)
				) {
					return;
				}
				const title = newPost.is_important
					? "🔥 Ważna Wiadomość!"
					: "📢 GKS Strzegowo - Aktualności";
				showLocalToast(
					title,
					newPost.title,
					"newspaper",
					"/news"
				);
			}
		);

		// 2. Uruchomienie nasłuchu nowych ogłoszeń (Announcements)
		channel.on(
			"postgres_changes",
			{ event: "INSERT", schema: "public", table: "announcements" },
			(payload) => {
				const newAnn = payload.new as any;
				if (
					isAudienceForTeams(
						newAnn,
						reachableTeamIds,
						profile?.role === "admin",
					)
				) {
					showLocalToast(
						"📢 Nowy komunikat klubowy!",
						newAnn.title,
						"bullhorn-variant-outline",
						"/news"
					);
					if (pathname !== "/news") {
						setUnreadAnnouncementsCount((prev) => prev + 1);
					}
				}
			}
		);

		// 3. Uruchomienie nasłuchu terminarza (Trainings & Matches)
		channel.on(
			"postgres_changes",
			{ event: "*", schema: "public", table: "trainings" },
			(payload) => {
				const newTraining = payload.new as any;
				if (
					newTraining &&
					isAudienceForTeams(
						{ team_id: newTraining.team_id },
						reachableTeamIds,
						profile?.role === "admin",
					)
				) {
					const training = newTraining;
					if (payload.eventType === "INSERT") {
						showLocalToast(
							"Dodano nowy mecz / trening",
							`${training.title} - ${training.time}`,
							"calendar-plus",
							"/training"
						);
					} else if (payload.eventType === "UPDATE") {
						showLocalToast(
							"Zaktualizowano wydarzenie w terminarzu",
							`${training.title} - ${training.time}`,
							"calendar-edit",
							"/training"
						);
					}
				}
			}
		);

		channel.on(
			"postgres_changes",
			{ event: "*", schema: "public", table: "matches" },
			(payload) => {
				const match = payload.new as any;
				if (
					!match ||
					!isAudienceForTeams(
						{ team_id: match.team_id },
						reachableTeamIds,
						profile?.role === "admin",
					)
				) {
					return;
				}

				showLocalToast(
					payload.eventType === "INSERT"
						? "Dodano nowy mecz"
						: "Zaktualizowano mecz",
					`${match.opponent} - ${match.location}`,
					payload.eventType === "INSERT"
						? "calendar-plus"
						: "calendar-edit",
					"/training",
				);
			},
		);

		// Aktywacja subskrypcji realtime
		channel.subscribe();

		return () => {
			void supabase.removeChannel(channel);
		};
	}, [
		user,
		profile,
		pathname,
		reachableTeamIds,
		showLocalToast,
	]);

	useEffect(() => {
		if (!user) return;

		const channel = supabase.channel(`chat-notifications:${user.id}`);
		chatConversationIds.forEach((conversationId) => {
			channel.on(
				"postgres_changes",
				{
					event: "INSERT",
					schema: "public",
					table: "chat_messages",
					filter: `conversation_id=eq.${conversationId}`,
				},
				(payload) => {
					const message = payload.new as {
						conversation_id: string;
						sender_id: string;
						sender_name: string | null;
						content: string;
					};
					if (message.sender_id === user.id) {
						void refreshUnreadChats();
						return;
					}

					if (activeChatId === message.conversation_id) {
						void markChatAsRead(message.conversation_id).catch((error) => {
							console.error("Cannot refresh active chat read state:", error);
						});
						return;
					}

					void refreshUnreadChats();
					showLocalToast(
						`Nowa wiadomość od: ${message.sender_name || "Czat"}`,
						message.content,
						"message-text-outline",
						"/chat",
					);
				},
			);
		});

		channel.subscribe();
		return () => {
			void supabase.removeChannel(channel);
		};
	}, [
		activeChatId,
		chatConversationIds,
		markChatAsRead,
		refreshUnreadChats,
		showLocalToast,
		user,
	]);

	return (
		<NotificationContext.Provider value={{ showLocalToast, unreadChatsCount, unreadAnnouncementsCount, refreshUnreadChats, markChatAsRead, setActiveChatId }}>
			{children}

			{/* Graficzny baner powiadomień w pierwszym planie */}
			{toastVisible && (
				<Animated.View
					style={[
						styles.toastContainer,
						{
							transform: [{ translateY: slideAnim }],
						},
					]}
				>
					<TouchableOpacity
						activeOpacity={0.92}
						onPress={handleToastPress}
						style={styles.toastPressable}
					>
						<View style={styles.toastIconWrapper}>
							<MaterialCommunityIcons
								name={toastIcon as any}
								size={22}
								color={COLORS.white}
							/>
						</View>
						<View style={styles.toastContent}>
							<Text style={styles.toastTitle} numberOfLines={1}>
								{toastTitle}
							</Text>
							<Text style={styles.toastBody} numberOfLines={2}>
								{toastBody}
							</Text>
						</View>
						<TouchableOpacity
							onPress={(e) => {
								e.stopPropagation();
								hideLocalToast();
							}}
							style={styles.toastCloseBtn}
						>
							<MaterialCommunityIcons
								name="close"
								size={18}
								color={COLORS.textLight}
							/>
						</TouchableOpacity>
					</TouchableOpacity>
				</Animated.View>
			)}
		</NotificationContext.Provider>
	);
};

const styles = StyleSheet.create({
	toastContainer: {
		position: "absolute",
		left: 12,
		right: 12,
		zIndex: 99999,
		backgroundColor: COLORS.white,
		borderRadius: 16,
		// Premium cień (iOS)
		shadowColor: "#0f172a",
		shadowOffset: { width: 0, height: 6 },
		shadowOpacity: 0.12,
		shadowRadius: 16,
		// Premium cień (Android)
		elevation: 8,
		borderWidth: 1,
		borderColor: COLORS.border,
		overflow: "hidden",
	},
	toastPressable: {
		flexDirection: "row",
		alignItems: "center",
		paddingVertical: 14,
		paddingHorizontal: 16,
	},
	toastIconWrapper: {
		width: 38,
		height: 38,
		borderRadius: 12,
		backgroundColor: COLORS.primary,
		alignItems: "center",
		justifyContent: "center",
	},
	toastContent: {
		flex: 1,
		marginLeft: 12,
		marginRight: 8,
	},
	toastTitle: {
		fontSize: 14,
		fontFamily: FONTS.extraBold,
		color: COLORS.textDark,
		marginBottom: 1,
	},
	toastBody: {
		fontSize: 13,
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		lineHeight: 17,
	},
	toastCloseBtn: {
		padding: 4,
		alignSelf: "flex-start",
	},
});
