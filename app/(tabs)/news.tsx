import React, { useState, useEffect, useRef } from "react";
import { View, FlatList, ActivityIndicator, RefreshControl, Dimensions, ImageBackground, ScrollView, TouchableOpacity, Image, Alert, Animated, Platform, Linking, KeyboardAvoidingView, Modal, Share } from "react-native";
import * as Haptics from "expo-haptics";
import { styles } from "../../css/news";
import { Card, Title, Paragraph, Text, Button, Portal, Dialog, FAB, TextInput, Switch } from "react-native-paper";
import { MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import { supabase } from "../../lib/supabase";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { useAuth } from "../../contexts/AuthContext";
import { router, useNavigation } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { NewsItem, AnnouncementItem, Team } from "../../types";
import { SAMPLE_IMAGES } from "../../constants";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import { LinearGradient } from "expo-linear-gradient";
import SponsorsSection, {
	useSponsors,
	MainSponsorTopBar,
	InFeedSponsorCard,
	PartnersFlashscoreBanner,
	SponsorsFullModal,
} from "../../components/SponsorsSection";
import { sendExpoPushNotification } from "../../lib/notifications";

const extractFirstImageUrl = (item: NewsItem): string | null => {
	if (!item) return null;

	let candidate: any = null;

	// 1. Sprawdź tablicę/pole images
	if (item.images) {
		if (Array.isArray(item.images) && item.images.length > 0) {
			candidate = item.images[0];
		} else if (typeof (item.images as unknown) === "string") {
			const strImages = item.images as unknown as string;
			if (strImages.trim().length > 0) {
				try {
					const parsed = JSON.parse(strImages);
					if (Array.isArray(parsed) && parsed.length > 0) {
						candidate = parsed[0];
					} else if (typeof parsed === "string") {
						candidate = parsed;
					}
				} catch (e) {
					candidate = strImages;
				}
			}
		}
	}

	// 2. Jeśli brak candidate w images, sprawdź image_url
	if (!candidate && item.image_url && typeof item.image_url === "string") {
		candidate = item.image_url;
	}

	if (!candidate || typeof candidate !== "string") return null;

	let url = candidate.trim();
	if (url.length < 5) return null;

	// Oczyszczenie z uciekających znaków &
	url = url.replace(/\\u0026/g, "&");

	// Zamiana localhost / 127.0.0.1 na IP Supabase jeśli dotyczy lokalnego Supabase CLI
	const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
	if (supabaseUrl && (url.includes("localhost") || url.includes("127.0.0.1"))) {
		try {
			const hostMatch = supabaseUrl.match(/^https?:\/\/([^/]+)/);
			if (hostMatch && hostMatch[1]) {
				url = url.replace(/(localhost|127\.0\.0\.1)(:\d+)?/, hostMatch[1]);
			}
		} catch (e) {
			console.warn("Błąd parsowania adresu URL Supabase:", e);
		}
	}

	return url;
};

const getNewsImage = (item: NewsItem, index: number) => {
	const extracted = extractFirstImageUrl(item);
	if (extracted) {
		return extracted;
	}
	const idx = index >= 0 ? index : 0;
	return SAMPLE_IMAGES[idx % SAMPLE_IMAGES.length];
};

const EMOJI_LIST = ["⚽", "📢", "🏆", "🚨", "📌", "🗓️", "🥇", "🥈", "🥉", "💪", "🔥", "🧤", "🎯", "👍", "⭐", "❓", "❗", "💬", "❤️", "🙌"];

export default function NewsScreen() {
	const insets = useSafeAreaInsets();
	const { user, profile } = useAuth();
	const [activeTab, setActiveTab] = useState<string>("news");
	const [news, setNews] = useState<NewsItem[]>([]);
	const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
	const { sponsors } = useSponsors();
	const [sponsorsModalVisible, setSponsorsModalVisible] = useState(false);
	const [showAllNews, setShowAllNews] = useState(false);
	const INITIAL_NEWS_LIMIT = 4;

	// Stan dla formularzy dodawania postów
	const [isAddNewsVisible, setIsAddNewsVisible] = useState(false);
	const [isAddAnnouncementVisible, setIsAddAnnouncementVisible] = useState(false);
	const [newsTitle, setNewsTitle] = useState("");
	const [newsContent, setNewsContent] = useState("");
	const [imageUris, setImageUris] = useState<string[]>([]);
	const [carouselIndex, setCarouselIndex] = useState(0);
	const [uploading, setUploading] = useState(false);
	const [newsIsFirstTeam, setNewsIsFirstTeam] = useState(false);
	const [newsIsImportant, setNewsIsImportant] = useState(false);
	const [newsYoutubeUrl, setNewsYoutubeUrl] = useState("");
	const [editNewsId, setEditNewsId] = useState<number | null>(null);
	const [reactions, setReactions] = useState<{ [newsId: number]: { [emoji: string]: number } }>({});
	const [myReactions, setMyReactions] = useState<{ [newsId: number]: string[] }>({});
	const [announcementTitle, setAnnouncementTitle] = useState("");
	const [announcementContent, setAnnouncementContent] = useState("");
	const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
	const [teamMenuVisible, setTeamMenuVisible] = useState(false);
	const [teams, setTeams] = useState<Team[]>([]);
	const fadeAnim = useState(new Animated.Value(1))[0];
	const slideAnim = useState(new Animated.Value(0))[0];

	// Animowany suwak górnych zakładek (na wzór ClubTabBar)
	const [tabBarWidth, setTabBarWidth] = useState(0);
	const tabIndicatorX = useRef(new Animated.Value(0)).current;

	const tabs = [
		{ id: "news", label: "News", icon: "newspaper-variant-outline", activeIcon: "newspaper-variant" },
		...(user ? [{ id: "announcements", label: "Ogłoszenia", icon: "bullhorn-outline", activeIcon: "bullhorn" }] : []),
		{ id: "table", label: "Tabela", icon: "trophy-outline", activeIcon: "trophy" },
	];

	const activeTabIndex = Math.max(
		0,
		tabs.findIndex((t) => t.id === activeTab)
	);

	const tabItemWidth = tabs.length > 0 && tabBarWidth > 0 ? tabBarWidth / tabs.length : 0;

	useEffect(() => {
		if (tabItemWidth === 0) return;
		Animated.spring(tabIndicatorX, {
			toValue: activeTabIndex * tabItemWidth,
			useNativeDriver: true,
			friction: 8,
			tension: 100,
		}).start();
	}, [activeTabIndex, tabItemWidth]);

	const handleTabChange = (newTab: string) => {
		if (newTab === activeTab) return;

		void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

		// 1. Animacja zanikania dotychczasowej zakładki (Fade-out)
		Animated.parallel([
			Animated.timing(fadeAnim, {
				toValue: 0,
				duration: 110,
				useNativeDriver: true,
			}),
			Animated.timing(slideAnim, {
				toValue: -6,
				duration: 110,
				useNativeDriver: true,
			})
		]).start(() => {
			// 2. Po zaniknięciu podmieniamy zakładkę w tle
			setActiveTab(newTab);

			// Pozycja startowa pojawiania się (wsuwanie z dołu)
			slideAnim.setValue(8);

			// 3. Animacja pojawiania się nowej zakładki (Fade-in)
			Animated.parallel([
				Animated.timing(fadeAnim, {
					toValue: 1,
					duration: 160,
					useNativeDriver: true,
				}),
				Animated.timing(slideAnim, {
					toValue: 0,
					duration: 160,
					useNativeDriver: true,
				})
			]).start();
		});
	};

	const navigation = useNavigation();

	useEffect(() => {
		if (!user) {
			setActiveTab("news");
			tabIndicatorX.setValue(0);
		}
	}, [user]);

	useEffect(() => {
		// Animacja za każdym razem gdy ekran zyskuje focus (np. zmiana dolnej zakładki)
		const unsubscribe = navigation.addListener("focus", () => {
			if (!user) {
				setActiveTab("news");
				tabIndicatorX.setValue(0);
			}
			fadeAnim.setValue(0);
			slideAnim.setValue(12);
			Animated.parallel([
				Animated.timing(fadeAnim, {
					toValue: 1,
					duration: 250,
					useNativeDriver: true,
				}),
				Animated.timing(slideAnim, {
					toValue: 0,
					duration: 250,
					useNativeDriver: true,
				})
			]).start();
		});
		return unsubscribe;
	}, [navigation, user]);

	useEffect(() => {
		if (profile?.role === "admin") {
			const fetchTeams = async () => {
				const { data } = await supabase.from("teams").select("id, name");
				if (data) setTeams(data);
			};
			fetchTeams();
		}
	}, [profile]);

	const pickImage = async () => {
		if (imageUris.length >= 3) {
			alert("Możesz dodać maksymalnie 3 zdjęcia.");
			return;
		}
		const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (permissionResult.granted === false) {
			alert("Wymagane jest zezwolenie na dostęp do galerii!");
			return;
		}

		const result = await ImagePicker.launchImageLibraryAsync({
			mediaTypes: ImagePicker.MediaTypeOptions.Images,
			allowsEditing: false,
			quality: 0.8,
			allowsMultipleSelection: true,
			selectionLimit: 3 - imageUris.length,
		});

		if (!result.canceled && result.assets.length > 0) {
			const picked = result.assets.map((a) => a.uri);
			setImageUris((prev) => [...prev, ...picked].slice(0, 3));
		}
	};

	const takePhoto = async () => {
		if (imageUris.length >= 3) {
			alert("Możesz dodać maksymalnie 3 zdjęcia.");
			return;
		}
		const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
		if (permissionResult.granted === false) {
			alert("Wymagane jest zezwolenie na dostęp do aparatu!");
			return;
		}

		const result = await ImagePicker.launchCameraAsync({
			mediaTypes: ImagePicker.MediaTypeOptions.Images,
			allowsEditing: false,
			quality: 0.8,
		});

		if (!result.canceled && result.assets[0]?.uri) {
			setImageUris((prev) => [...prev, result.assets[0].uri].slice(0, 3));
		}
	};

	const removeImage = (index: number) => {
		setImageUris((prev) => prev.filter((_, i) => i !== index));
	};

	const uploadImage = async (uri: string): Promise<string> => {
		let arrayBuffer: ArrayBuffer;

		if (Platform.OS === "web") {
			const response = await fetch(uri);
			const blob = await response.blob();
			arrayBuffer = await blob.arrayBuffer();
		} else {
			const base64 = await FileSystem.readAsStringAsync(uri, {
				encoding: "base64",
			});
			arrayBuffer = decode(base64);
		}

		const fileExt = uri.split('.').pop() || 'jpg';
		const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
		const filePath = fileName;

		const { error } = await supabase.storage
			.from('news-images')
			.upload(filePath, arrayBuffer, {
				contentType: `image/${fileExt === 'png' ? 'png' : 'jpeg'}`,
				upsert: true
			});

		if (error) throw error;

		const { data: publicUrlData } = supabase.storage
			.from('news-images')
			.getPublicUrl(filePath);

		return publicUrlData.publicUrl;
	};

	const handleStartEdit = (item: NewsItem) => {
		setEditNewsId(item.id);
		setNewsTitle(item.title);
		setNewsContent(item.content);
		const itemImages = item.images && item.images.length > 0
			? item.images
			: (item.image_url ? [item.image_url] : []);
		setImageUris(itemImages);
		setNewsIsFirstTeam(item.is_first_team || false);
		setNewsIsImportant(item.is_important || false);
		setNewsYoutubeUrl(item.youtube_url || "");
		setIsAddNewsVisible(true);
	};

	const handleCancelNewsForm = () => {
		setEditNewsId(null);
		setNewsTitle("");
		setNewsContent("");
		setImageUris([]);
		setNewsIsFirstTeam(false);
		setNewsIsImportant(false);
		setNewsYoutubeUrl("");
		setIsAddNewsVisible(false);
	};

	const confirmDelete = (id: number) => {
		Alert.alert(
			"Usuń aktualność",
			"Czy na pewno chcesz usunąć tę aktualność? Tej operacji nie można cofnąć.",
			[
				{ text: "Anuluj", style: "cancel" },
				{
					text: "Usuń",
					style: "destructive",
					onPress: () => handleDeleteNews(id),
				},
			]
		);
	};

	const handleDeleteNews = async (id: number) => {
		try {
			setLoading(true);

			// Pobierz informację o newsie, żeby sprawdzić czy ma przypisany obrazek w Storage
			const { data: itemData } = await supabase
				.from("news")
				.select("image_url")
				.eq("id", id)
				.single();

			// Usuń rekord z bazy danych
			const { error } = await supabase
				.from("news")
				.delete()
				.eq("id", id);

			if (error) throw error;

			// Jeśli news miał obrazek i nie był to Picsum/Unsplash, usuń go również ze Storage
			if (itemData?.image_url && itemData.image_url.includes("news-images/")) {
				try {
					const fileName = itemData.image_url.split("/news-images/").pop();
					if (fileName) {
						await supabase.storage.from("news-images").remove([fileName]);
					}
				} catch (e) {
					console.warn("Błąd usuwania pliku ze storage:", e);
				}
			}

			fetchData();
		} catch (err: any) {
			console.error("Error deleting news:", err);
			alert("Błąd podczas usuwania aktualności: " + err.message);
		} finally {
			setLoading(false);
		}
	};

	const handleAddNews = async () => {
		if (!newsTitle.trim() || !newsContent.trim()) {
			alert("Tytuł i treść są wymagane");
			return;
		}

		try {
			setUploading(true);
			const uploadedUrls: string[] = [];

			for (const uri of imageUris) {
				if (uri && (uri.startsWith("file://") || uri.startsWith("ph://") || uri.startsWith("content://") || uri.startsWith("blob:"))) {
					const url = await uploadImage(uri);
					uploadedUrls.push(url);
				} else {
					uploadedUrls.push(uri);
				}
			}

			const primaryUrl = uploadedUrls[0] || null;

			if (editNewsId !== null) {
				const { error } = await supabase
					.from("news")
					.update({
						title: newsTitle.trim(),
						content: newsContent.trim(),
						image_url: primaryUrl,
						images: uploadedUrls,
						is_first_team: newsIsFirstTeam,
						is_important: newsIsImportant,
						youtube_url: newsYoutubeUrl.trim() || null,
					})
					.eq("id", editNewsId);

				if (error) throw error;
			} else {
				const { error } = await supabase.from("news").insert([
					{
						title: newsTitle.trim(),
						content: newsContent.trim(),
						image_url: primaryUrl,
						images: uploadedUrls,
						is_first_team: newsIsFirstTeam,
						is_important: newsIsImportant,
						youtube_url: newsYoutubeUrl.trim() || null,
					},
				]);

				if (error) throw error;

				// Wysyłamy powiadomienie Push do urządzeń użytkowników
				void sendExpoPushNotification({
					title: newsIsImportant ? `🔥 ${newsTitle.trim()}` : `⚽ ${newsTitle.trim()}`,
					body: newsContent.trim().slice(0, 140) + (newsContent.length > 140 ? "..." : ""),
					data: { screen: "/news", tab: "news" },
					isImportant: newsIsImportant,
				});
			}

			handleCancelNewsForm();
			fetchData();
		} catch (err: any) {
			console.error("Error saving news:", err);
			alert("Błąd podczas zapisywania aktualności: " + err.message);
		} finally {
			setUploading(false);
		}
	};

	const handleAddAnnouncement = async () => {
		if (!announcementTitle.trim() || !announcementContent.trim()) {
			alert("Tytuł i treść są wymagane");
			return;
		}

		try {
			const targetIds = selectedTeamIds.map((id) => parseInt(id)).filter((id) => !isNaN(id));
			const primaryTeamId = targetIds.length > 0 ? targetIds[0] : null;

			const { error } = await supabase.from("announcements").insert([
				{
					sender_id: user?.id,
					team_id: primaryTeamId,
					target_team_ids: targetIds.length > 0 ? targetIds : null,
					title: announcementTitle.trim(),
					content: announcementContent.trim(),
				},
			]);

			if (error) throw error;

			// Wysyłamy powiadomienie Push do członków grupy / sztabu
			void sendExpoPushNotification({
				title: `📢 ${announcementTitle.trim()}`,
				body: announcementContent.trim().slice(0, 140) + (announcementContent.length > 140 ? "..." : ""),
				data: { screen: "/news", tab: "announcements" },
				targetTeamIds: targetIds.length > 0 ? targetIds : null,
				isImportant: true,
			});

			setAnnouncementTitle("");
			setAnnouncementContent("");
			setSelectedTeamIds([]);
			setIsAddAnnouncementVisible(false);

			fetchData();
		} catch (err: any) {
			console.error("Error adding announcement:", err);
			alert("Błąd podczas dodawania ogłoszenia: " + err.message);
		}
	};

	const confirmDeleteAnnouncement = (id: number) => {
		Alert.alert(
			"Usuń komunikat",
			"Czy na pewno chcesz usunąć ten komunikat?",
			[
				{ text: "Anuluj", style: "cancel" },
				{
					text: "Usuń",
					style: "destructive",
					onPress: async () => {
						try {
							const { error } = await supabase.from("announcements").delete().eq("id", id);
							if (error) throw error;
							fetchData();
						} catch (err: any) {
							Alert.alert("Błąd", "Nie udało się usunąć komunikatu: " + err.message);
						}
					},
				},
			]
		);
	};

	const fetchData = async () => {
		try {
			setLoading(true);

			// 1. Pobierz aktualności (najważniejsze pierwsze, potem według daty)
			const { data: newsData, error: newsError } = await supabase
				.from("news")
				.select("*")
				.order("is_important", { ascending: false, nullsFirst: false })
				.order("created_at", { ascending: false });

			if (newsError) throw newsError;
			setNews(newsData || []);

			// 2. Pobierz zespoły (do wysyłki komunikatów do grup)
			const { data: teamsData, error: teamsError } = await supabase
				.from("teams")
				.select("id, name, coach_id")
				.eq("is_active", true);

			if (teamsError) throw teamsError;
			setTeams(teamsData || []);

			// 3. Pobierz ogłoszenia (tylko dla zalogowanych)
			if (user) {
				let query = supabase
					.from("announcements")
					.select("*, sender:profiles!announcements_sender_id_fkey(first_name, last_name, role)");

				if (profile && profile.role !== "admin" && profile.role !== "coach") {
					const userTeamId = profile.team_id;
					if (userTeamId) {
						query = query.or(`team_id.is.null,team_id.eq.${userTeamId},target_team_ids.cs.{${userTeamId}}`);
					} else {
						query = query.is("team_id", null);
					}
				}

				const { data: annData, error: annError } = await query.order("created_at", { ascending: false });
				if (annError) throw annError;
				setAnnouncements(annData || []);
			}

			// 4. Pobierz reakcje kibiców z Supabase
			const { data: reactionsData } = await supabase
				.from("news_reactions")
				.select("news_id, emoji, user_id");

			if (reactionsData) {
				const map: { [newsId: number]: { [emoji: string]: number } } = {};
				const myMap: { [newsId: number]: string[] } = {};

				reactionsData.forEach((r) => {
					if (!map[r.news_id]) map[r.news_id] = {};
					map[r.news_id][r.emoji] = (map[r.news_id][r.emoji] || 0) + 1;

					if (user && r.user_id === user.id) {
						if (!myMap[r.news_id]) myMap[r.news_id] = [];
						myMap[r.news_id].push(r.emoji);
					}
				});

				setReactions(map);
				setMyReactions(myMap);
			}
		} catch (error) {
			console.error("Error fetching news/announcements data:", error);
		} finally {
			setLoading(false);
			setRefreshing(false);
		}
	};

	useEffect(() => {
		if (!user) {
			setActiveTab("news");
		}
		fetchData();
	}, [user, profile]);

	const sortTeamsOrdered = (teamsList: Team[]) => {
		return [...teamsList].sort((a, b) => {
			const nameA = a.name.toLowerCase();
			const nameB = b.name.toLowerCase();

			// 1. Pierwszy Zespół / Seniorzy zawsze na samej górze
			const isSeniorA = nameA.includes("senior") || nameA.includes("pierwszy") || nameA.includes("i zespół");
			const isSeniorB = nameB.includes("senior") || nameB.includes("pierwszy") || nameB.includes("i zespół");
			if (isSeniorA && !isSeniorB) return -1;
			if (!isSeniorA && isSeniorB) return 1;

			// 2. Wyciąganie wieku z roczników U-XX (np. U-19 przed U-15 przed U-10 -> starszaki przed najmłodszymi)
			const matchA = nameA.match(/u-?(\d+)/i);
			const matchB = nameB.match(/u-?(\d+)/i);

			if (matchA && matchB) {
				return parseInt(matchB[1]) - parseInt(matchA[1]);
			}
			if (matchA && !matchB) return -1;
			if (!matchA && matchB) return 1;

			return nameA.localeCompare(nameB, "pl");
		});
	};

	const getVisibleTeamsForAnnouncement = () => {
		if (profile?.role === "admin") {
			return sortTeamsOrdered(teams);
		}
		if (profile?.role === "coach") {
			return sortTeamsOrdered(teams.filter(t => t.coach_id === user?.id));
		}
		return [];
	};

	const onRefresh = () => {
		setRefreshing(true);
		fetchData();
	};

	const formatDate = (dateString: string) => {
		if (!dateString) return "";
		const date = new Date(dateString);
		return date.toLocaleDateString("pl-PL", {
			day: "2-digit",
			month: "long",
			year: "numeric",
			hour: "2-digit",
			minute: "2-digit",
		});
	};

	const getReadTime = (content?: string) => {
		if (!content) return "1 min";
		const words = content.trim().split(/\s+/).length;
		const mins = Math.max(1, Math.ceil(words / 180));
		return `${mins} min`;
	};

	const handleShareNews = async (item: NewsItem | null) => {
		if (!item) return;
		try {
			await Share.share({
				title: item.title,
				message: `${item.title}\n\nCzytaj więcej w aplikacji GKS Strzegowo!${item.youtube_url ? `\nTransmisja: ${item.youtube_url}` : ""}`,
			});
		} catch (e) {
			console.warn("Share error:", e);
		}
	};

	const renderNewsItem = ({ item, index }: { item: NewsItem; index: number }) => {
		const imageUrl = getNewsImage(item, index);
		let swipeableRef: SwipeableMethods | null = null;
		const itemReactions = reactions[item.id] || {};
		const totalReactions = Object.values(itemReactions).reduce((sum, val) => sum + val, 0);
		const readTime = getReadTime(item.content);

		const renderRightActions = (isFeatured: boolean) => (progress: any, dragX: any) => {
			return (
				<View style={isFeatured ? styles.swipeActionsContainerFeatured : styles.swipeActionsContainerSmall}>
					<TouchableOpacity
						style={[styles.swipeActionBtn, styles.editActionBtn]}
						onPress={() => {
							swipeableRef?.close();
							handleStartEdit(item);
						}}
					>
						<MaterialIcons name="edit" size={22} color={COLORS.white} />
						<Text style={styles.swipeActionText}>Edytuj</Text>
					</TouchableOpacity>
					<TouchableOpacity
						style={[styles.swipeActionBtn, styles.deleteActionBtn]}
						onPress={() => {
							swipeableRef?.close();
							confirmDelete(item.id);
						}}
					>
						<MaterialIcons name="delete" size={22} color={COLORS.white} />
						<Text style={styles.swipeActionText}>Usuń</Text>
					</TouchableOpacity>
				</View>
			);
		};

		if (index === 0) {
			// Główny (pierwszy) news – duża karta wyróżniona (16:9 z płynnym gradientem i badge'ami)
			const content = (
				<TouchableOpacity activeOpacity={0.93} onPress={() => setSelectedNews(item)}>
					<Card style={styles.featuredCard}>
						<View style={styles.featuredImageContainer}>
							<Image
								source={{ uri: imageUrl }}
								style={styles.featuredCover}
								resizeMode="cover"
							/>
							<LinearGradient
								colors={["transparent", "rgba(10, 15, 29, 0.4)", "rgba(10, 15, 29, 0.9)"]}
								style={styles.featuredOverlay}
							/>
							<View style={styles.featuredBadgesRow}>
								<View style={styles.featuredBadge}>
									<Text style={styles.featuredBadgeText}>
										{item.is_important ? "🔥 NAJWAŻNIEJSZE" : item.is_first_team ? "⚽ I ZESPÓŁ" : "📢 AKTUALNOŚCI"}
									</Text>
								</View>
								{item.youtube_url && (
									<View style={styles.featuredVideoBadge}>
										<MaterialCommunityIcons name="play-circle" size={13} color={COLORS.white} />
										<Text style={styles.featuredVideoBadgeText}>WIDEO</Text>
									</View>
								)}
								{totalReactions > 0 && (
									<View style={styles.featuredReactionsBadge}>
										<MaterialCommunityIcons name="heart" size={12} color="#EF4444" />
										<Text style={styles.featuredReactionsText}>{totalReactions}</Text>
									</View>
								)}
							</View>
						</View>
						<Card.Content style={styles.featuredContent}>
							<Title style={styles.featuredTitle}>{item.title}</Title>
							<View style={styles.featuredMetaRow}>
								<View style={styles.featuredDateRow}>
									<MaterialCommunityIcons name="clock-outline" size={13} color={COLORS.textLight} />
									<Text style={styles.featuredDate}>{formatDate(item.created_at)}</Text>
								</View>
								<Text style={styles.featuredReadTime}>• ⏱️ {readTime}</Text>
							</View>
							<Paragraph numberOfLines={3} style={styles.featuredContentText}>
								{item.content}
							</Paragraph>
						</Card.Content>
					</Card>
				</TouchableOpacity>
			);

			if (user && profile?.role === "admin") {
				return (
					<View style={{ marginBottom: 16 }}>
						<ReanimatedSwipeable
							ref={ref => { swipeableRef = ref; }}
							renderRightActions={renderRightActions(true)}
							friction={2}
							rightThreshold={40}
						>
							{content}
						</ReanimatedSwipeable>
					</View>
				);
			}
			return <View style={{ marginBottom: 16 }}>{content}</View>;
		}

		// Kolejne newsy – nowoczesne karty 16:10 Flashscore z tagami, czasem czytania i reakcjami
		const content = (
			<TouchableOpacity activeOpacity={0.9} onPress={() => setSelectedNews(item)}>
				<Card style={styles.smallCard}>
					<View style={styles.horizontalRow}>
						<View style={styles.smallCoverWrapper}>
							<Image
								source={{ uri: imageUrl }}
								style={styles.smallCover}
								resizeMode="cover"
							/>
							{item.youtube_url && (
								<View style={styles.smallVideoPlayBadge}>
									<MaterialCommunityIcons name="play" size={12} color={COLORS.white} />
								</View>
							)}
						</View>
						<View style={styles.smallCardTextContent}>
							<View style={styles.smallBadgeRow}>
								<Text
									style={[
										styles.smallNewsBadge,
										item.is_important
											? styles.badgeImportant
											: item.is_first_team
											? styles.badgeSenior
											: styles.badgeDefault,
									]}
								>
									{item.is_important ? "WAŻNE" : item.is_first_team ? "I ZESPÓŁ" : "KLUB"}
								</Text>
								{totalReactions > 0 && (
									<View style={styles.smallReactionsPill}>
										<MaterialCommunityIcons name="heart" size={10} color="#EF4444" />
										<Text style={styles.smallReactionsPillText}>{totalReactions}</Text>
									</View>
								)}
							</View>
							<Title numberOfLines={2} style={styles.smallCardTitle}>
								{item.title}
							</Title>
							<View style={styles.smallCardDateRow}>
								<MaterialCommunityIcons name="clock-outline" size={12} color={COLORS.textLight} />
								<Text style={styles.smallCardDate}>
									{formatDate(item.created_at)} • ⏱️ {readTime}
								</Text>
							</View>
						</View>
					</View>
				</Card>
			</TouchableOpacity>
		);

		const isRoleAdmin = !!(user && profile?.role === "admin");
		const cardElement = isRoleAdmin ? (
			<View style={{ marginBottom: 10 }}>
				<ReanimatedSwipeable
					ref={ref => { swipeableRef = ref; }}
					renderRightActions={renderRightActions(false)}
					friction={2}
					rightThreshold={40}
				>
					{content}
				</ReanimatedSwipeable>
			</View>
		) : (
			<View style={{ marginBottom: 10 }}>{content}</View>
		);

		// Naturalne wplecenie karty Sponsora Głównego / Strategicznego po 2. newsie
		if (index === 1) {
			const featuredSponsor =
				sponsors.find((s) => s.category === "main") ||
				sponsors.find((s) => s.category === "strategic") ||
				(sponsors.length > 0 ? sponsors[0] : undefined);

			return (
				<View>
					{cardElement}
					<InFeedSponsorCard
						sponsor={featuredSponsor}
						onOpenModal={() => setSponsorsModalVisible(true)}
					/>
				</View>
			);
		}

		return cardElement;
	};

	const handleShareAnnouncement = async (item: AnnouncementItem) => {
		try {
			await Share.share({
				title: item.title,
				message: `📢 ${item.title}\n\n${item.content}\n\n— GKS Strzegowo (Oficjalny komunikat)`,
			});
		} catch (e) {
			console.warn("Share error:", e);
		}
	};

	const renderAnnouncementItem = ({ item }: { item: AnnouncementItem }) => {
		const isUrgent =
			item.title.toUpperCase().includes("PILNE") ||
			item.title.toUpperCase().includes("WAŻNE") ||
			item.content.toUpperCase().includes("PILNE") ||
			item.content.toUpperCase().includes("WAŻNE");

		const senderName = item.sender
			? `${item.sender.first_name} ${item.sender.last_name}`
			: "Sztab Szkoleniowy GKS";

		// Ustalenie drużyn docelowych
		const targetNames: string[] = [];
		if (item.target_team_ids && item.target_team_ids.length > 0) {
			item.target_team_ids.forEach((tId) => {
				const teamMatch = teams.find((t) => t.id === tId);
				if (teamMatch) targetNames.push(teamMatch.name);
			});
		} else if (item.team_id) {
			const teamMatch = teams.find((t) => t.id === item.team_id);
			if (teamMatch) targetNames.push(teamMatch.name);
		}

		const canDelete =
			user &&
			(profile?.role === "admin" ||
				(profile?.role === "coach" && item.sender_id === user.id));

		return (
			<View style={styles.announcementItemCard}>
				{/* Górny pasek: Autor, Rola i Data */}
				<View style={styles.announcementCardHeader}>
					<View style={styles.announcementAuthorRow}>
						<View style={styles.announcementAvatar}>
							<MaterialCommunityIcons
								name={item.sender?.role === "coach" ? "whistle" : "shield-account"}
								size={19}
								color={COLORS.primary}
							/>
						</View>
						<View style={styles.announcementAuthorInfo}>
							<Text style={styles.announcementAuthorName}>{senderName}</Text>
							<Text style={styles.announcementAuthorRole}>
								{item.sender?.role === "coach" ? "Trener" : "Zarząd Klubu"} • {formatDate(item.created_at)}
							</Text>
						</View>
					</View>

					{isUrgent ? (
						<View style={styles.announcementUrgentBadge}>
							<MaterialCommunityIcons name="alert-decagram" size={12} color="#DC2626" />
							<Text style={styles.announcementUrgentBadgeText}>PILNE</Text>
						</View>
					) : (
						<View style={styles.announcementNormalBadge}>
							<Text style={styles.announcementNormalBadgeText}>KOMUNIKAT</Text>
						</View>
					)}
				</View>

				{/* Wiersz adresatów / drużyn docelowych */}
				<View style={styles.announcementTargetRow}>
					{targetNames.length > 0 ? (
						targetNames.map((tName, idx) => (
							<View key={idx} style={styles.announcementTeamChip}>
								<MaterialCommunityIcons name="soccer" size={12} color={COLORS.primary} />
								<Text style={styles.announcementTeamChipText}>{tName}</Text>
							</View>
						))
					) : (
						<View style={styles.announcementGlobalChip}>
							<MaterialCommunityIcons name="earth" size={12} color="#166534" />
							<Text style={styles.announcementGlobalChipText}>Wszyscy Członkowie Klubu</Text>
						</View>
					)}
				</View>

				{/* Tytuł ogłoszenia */}
				<Text style={styles.announcementTitle}>{item.title}</Text>

				{/* Treść */}
				<Text style={styles.announcementContentText}>{item.content}</Text>

				<View style={styles.announcementDivider} />

				{/* Stopka: weryfikacja i akcje */}
				<View style={styles.announcementFooterRow}>
					<View style={styles.announcementFooterLeft}>
						<MaterialCommunityIcons name="check-decagram" size={14} color={COLORS.primary} />
						<Text style={styles.announcementFooterNotice}>Oficjalny komunikat GKS</Text>
					</View>

					<View style={styles.announcementFooterActions}>
						<TouchableOpacity
							activeOpacity={0.7}
							onPress={() => handleShareAnnouncement(item)}
							style={styles.announcementShareBtn}
						>
							<MaterialIcons name="share" size={14} color={COLORS.primary} />
							<Text style={styles.announcementShareBtnText}>Udostępnij</Text>
						</TouchableOpacity>

						{canDelete && (
							<TouchableOpacity
								activeOpacity={0.7}
								onPress={() => confirmDeleteAnnouncement(item.id)}
								style={styles.announcementDeleteBtn}
							>
								<MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
							</TouchableOpacity>
						)}
					</View>
				</View>
			</View>
		);
	};

	const renderLeagueTable = () => {
		const standings = [
			{ pos: 1, name: "Rzekunianka Rzekuń", m: 2, b: "12-0", pkt: 6, isMe: false },
			{ pos: 2, name: "Kurpik Kadzidło", m: 2, b: "5-3", pkt: 6, isMe: false },
			{ pos: 3, name: "Żbik Nasielsk", m: 2, b: "9-3", pkt: 4, isMe: false },
			{ pos: 4, name: "Kryształ Glinojeck", m: 2, b: "6-5", pkt: 4, isMe: false },
			{ pos: 5, name: "Narew II Ostrołęka", m: 2, b: "5-3", pkt: 4, isMe: false },
			{ pos: 6, name: "Mazowsze Jednorożec", m: 2, b: "5-8", pkt: 3, isMe: false },
			{ pos: 7, name: "Korona Szydłowo", m: 2, b: "1-6", pkt: 3, isMe: false },
			{ pos: 8, name: "Mławianka II Mława", m: 2, b: "6-4", pkt: 3, isMe: false },
			{ pos: 9, name: "ULKS Ołdaki", m: 2, b: "5-7", pkt: 3, isMe: false },
			{ pos: 10, name: "Wkra Żuromin", m: 2, b: "4-4", pkt: 3, isMe: false },
			{ pos: 11, name: "GKS Strzegowo", m: 2, b: "6-6", pkt: 3, isMe: true },
			{ pos: 12, name: "Konopianka Konopki", m: 2, b: "4-5", pkt: 1, isMe: false },
			{ pos: 13, name: "Opia Opinogóra", m: 2, b: "3-6", pkt: 1, isMe: false },
			{ pos: 14, name: "Ostrovia Ostrów Maz.", m: 2, b: "3-4", pkt: 1, isMe: false },
			{ pos: 15, name: "MKS Ciechanów", m: 2, b: "4-7", pkt: 0, isMe: false },
			{ pos: 16, name: "Orzeł Sypniewo", m: 2, b: "2-9", pkt: 0, isMe: false },
		];

		return (
			<ScrollView contentContainerStyle={styles.tableScrollContent} showsVerticalScrollIndicator={false}>
				<Card style={styles.tableCard}>
					<Card.Content style={{ paddingHorizontal: 0, paddingVertical: 12 }}>
						<Title style={styles.tableTitle}>Liga Okręgowa - Ciechanów-Ostrołęka</Title>
						<Text style={styles.tableSubtitle}>Sezon 2026/2027 (Źródło: RegioWyniki)</Text>

						{/* Nagłówek Tabeli */}
						<View style={styles.tableHeaderRow}>
							<Text style={[styles.tableCol, styles.colPos, styles.headerText]}>#</Text>
							<Text style={[styles.tableCol, styles.colName, styles.headerText, { textAlign: "left" }]}>Drużyna</Text>
							<Text style={[styles.tableCol, styles.colM, styles.headerText]}>M</Text>
							<Text style={[styles.tableCol, styles.colB, styles.headerText]}>Bramki</Text>
							<Text style={[styles.tableCol, styles.colPkt, styles.headerText]}>Pkt</Text>
						</View>

						{/* Wiersze tabeli */}
						{standings.map((row) => (
							<View
								key={row.pos}
								style={[
									styles.tableBodyRow,
									row.isMe && styles.tableRowHighlight,
								]}
							>
								<Text style={[
									styles.tableCol,
									styles.colPos,
									row.isMe ? styles.textHighlightBold : styles.bodyText,
									row.pos <= 2 && !row.isMe && { color: "#22c55e", fontFamily: FONTS.bold }
								]}>
									{row.pos}
								</Text>
								<Text style={[
									styles.tableCol,
									styles.colName,
									row.isMe ? styles.textHighlightBold : styles.bodyText,
									{ textAlign: "left" }
								]} numberOfLines={1}>
									{row.name}
								</Text>
								<Text style={[styles.tableCol, styles.colM, row.isMe ? styles.textHighlight : styles.bodyText]}>
									{row.m}
								</Text>
								<Text style={[styles.tableCol, styles.colB, row.isMe ? styles.textHighlight : styles.bodyText]}>
									{row.b}
								</Text>
								<Text style={[styles.tableCol, styles.colPkt, row.isMe ? styles.textHighlightBold : styles.bodyTextBold]}>
									{row.pkt}
								</Text>
							</View>
						))}
					</Card.Content>
				</Card>
			</ScrollView>
		);
	};
	const renderTabSwitcher = () => {
		return (
			<View style={styles.topTabBarOuter}>
				<View style={styles.topTabBarContainer}>
					<View
						style={styles.topTabBarRow}
						onLayout={(e) => setTabBarWidth(e.nativeEvent.layout.width)}
					>
						{tabItemWidth > 0 && (
							<Animated.View
								pointerEvents="none"
								style={[
									styles.topTabActiveIndicator,
									{
										width: Math.max(tabItemWidth - 4, 0),
										transform: [{ translateX: tabIndicatorX }],
									},
								]}
							/>
						)}

						{tabs.map((tab) => {
							const isActive = activeTab === tab.id;
							return (
								<TouchableOpacity
									key={tab.id}
									activeOpacity={0.7}
									onPress={() => handleTabChange(tab.id as any)}
									style={styles.topTabButton}
								>
									<MaterialCommunityIcons
										name={(isActive ? tab.activeIcon : tab.icon) as any}
										size={16}
										color={isActive ? COLORS.primary : "#64748B"}
										style={{ marginRight: 5 }}
									/>
									<Text
										style={[
											styles.topTabLabel,
											isActive ? styles.topTabLabelActive : styles.topTabLabelInactive,
										]}
									>
										{tab.label}
									</Text>
								</TouchableOpacity>
							);
						})}
					</View>
				</View>
			</View>
		);
	};

	const renderEmojiSelector = (onSelectEmoji: (emoji: string) => void) => (
		<View style={styles.emojiBarContainer}>
			<Text style={styles.emojiBarLabel}>Szybkie emotki (stuknij, aby wstawić do treści):</Text>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
				style={styles.emojiRowScroll}
			>
				{EMOJI_LIST.map((emoji, idx) => (
					<TouchableOpacity
						key={idx}
						activeOpacity={0.7}
						style={styles.emojiGridChip}
						onPress={() => onSelectEmoji(emoji)}
					>
						<Text style={styles.emojiText}>{emoji}</Text>
					</TouchableOpacity>
				))}
			</ScrollView>
		</View>
	);

	if (loading && !refreshing) {
		return (
			<View style={styles.loadingContainer}>
				<ActivityIndicator size="large" color={COLORS.primary} />
			</View>
		);
	}

	return (
		<ImageBackground
			source={require("../assets/logo_gks.png")}
			style={styles.container}
			imageStyle={styles.backgroundImageStyle}
		>
			{/* Custom Pill Tab Switcher */}
			{renderTabSwitcher()}

			{/* Prestiżowy, subtelny Top Bar ze Sponsorem Głównym */}
			<MainSponsorTopBar
				sponsors={sponsors}
				onOpenModal={() => setSponsorsModalVisible(true)}
			/>

			<Animated.View style={{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
				{activeTab === "news" ? (
					<FlatList
						data={showAllNews ? news : news.slice(0, INITIAL_NEWS_LIMIT)}
						renderItem={({ item, index }) => renderNewsItem({ item, index })}
						keyExtractor={(item) => item.id.toString()}
						contentContainerStyle={styles.list}
						refreshControl={
							<RefreshControl
								refreshing={refreshing}
								onRefresh={onRefresh}
								colors={[COLORS.primary]}
							/>
						}
						ListFooterComponent={
							<View style={{ paddingTop: 4, paddingBottom: 16 }}>
								{news.length > INITIAL_NEWS_LIMIT && (
									<TouchableOpacity
										activeOpacity={0.8}
										style={styles.showMoreBtn}
										onPress={() => setShowAllNews(!showAllNews)}
									>
										<Text style={styles.showMoreBtnText}>
											{showAllNews
												? "Zwiń do najnowszych"
												: `Czytaj starsze aktualności (+${news.length - INITIAL_NEWS_LIMIT})`}
										</Text>
										<MaterialCommunityIcons
											name={showAllNews ? "chevron-up" : "chevron-down"}
											size={18}
											color={COLORS.primary}
										/>
									</TouchableOpacity>
								)}
								<PartnersFlashscoreBanner
									sponsors={sponsors}
									onOpenModal={() => setSponsorsModalVisible(true)}
								/>
							</View>
						}
						ListEmptyComponent={
							<View style={styles.emptyContainer}>
								<Text style={styles.emptyText}>Brak aktualności na ten moment.</Text>
							</View>
						}
					/>
				) : activeTab === "announcements" ? (
					!user ? (
						<View style={styles.guestContainer}>
							<View style={styles.announcementsEmptyCard}>
								<View style={[styles.announcementsEmptyIconCircle, { backgroundColor: "#EFF6FF", borderColor: "#DBEAFE" }]}>
									<MaterialCommunityIcons name="shield-lock-outline" size={32} color={COLORS.primary} />
								</View>
								<Text style={styles.announcementsEmptyTitle}>Wewnętrzne Komunikaty Klubu</Text>
								<Text style={styles.announcementsEmptySubtitle}>
									Oficjalne ogłoszenia, wytyczne zbiórek i komunikaty sztabu trenerskiego są dostępne dla zarejestrowanych członków klubu i rodziców.
								</Text>
								<TouchableOpacity
									style={[styles.announcementsHeaderAddBtn, { marginTop: 18, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 }]}
									activeOpacity={0.8}
									onPress={() => router.push("/auth/login")}
								>
									<MaterialCommunityIcons name="login" size={16} color={COLORS.white} />
									<Text style={[styles.announcementsHeaderAddBtnText, { fontSize: 13.5 }]}>
										Zaloguj się do klubu
									</Text>
								</TouchableOpacity>
							</View>
						</View>
					) : (
						<FlatList
							data={announcements}
							renderItem={renderAnnouncementItem}
							keyExtractor={(item) => item.id.toString()}
							contentContainerStyle={styles.list}
							refreshControl={
								<RefreshControl
									refreshing={refreshing}
									onRefresh={onRefresh}
									colors={[COLORS.primary]}
								/>
							}
							ListHeaderComponent={
								<View style={styles.announcementsHeaderBanner}>
									<View style={styles.announcementsHeaderLeft}>
										<View style={styles.announcementsHeaderIconCircle}>
											<MaterialCommunityIcons name="bullhorn-outline" size={20} color={COLORS.primary} />
										</View>
										<View style={{ flex: 1 }}>
											<Text style={styles.announcementsHeaderTitle}>Tablica Komunikatów</Text>
											<Text style={styles.announcementsHeaderSubtitle}>
												Oficjalne wytyczne sztabu dla Twojej grupy
											</Text>
										</View>
									</View>
									{!!(user && (profile?.role === "admin" || profile?.role === "coach")) && (
										<TouchableOpacity
											activeOpacity={0.8}
											onPress={() => setIsAddAnnouncementVisible(true)}
											style={styles.announcementsHeaderAddBtn}
										>
											<MaterialIcons name="add" size={16} color={COLORS.white} />
											<Text style={styles.announcementsHeaderAddBtnText}>Dodaj</Text>
										</TouchableOpacity>
									)}
								</View>
							}
							ListEmptyComponent={
								<View style={styles.announcementsEmptyCard}>
									<View style={styles.announcementsEmptyIconCircle}>
										<MaterialCommunityIcons name="clipboard-check-outline" size={32} color="#94A3B8" />
									</View>
									<Text style={styles.announcementsEmptyTitle}>Wszystko na bieżąco!</Text>
									<Text style={styles.announcementsEmptySubtitle}>
										Brak nowych komunikatów dla Twojej grupy. Gdy trener wyznaczy zbiórkę lub opublikuje wytyczne, pojawią się w tym miejscu.
									</Text>
								</View>
							}
						/>
					)
				) : (
					renderLeagueTable()
				)}
			</Animated.View>

			{/* Nowoczesny czytnik aktualności Slide-Up Sheet */}
			<Modal
				visible={!!selectedNews}
				animationType="slide"
				transparent={true}
				statusBarTranslucent={true}
				onRequestClose={() => {
					setSelectedNews(null);
					setCarouselIndex(0);
				}}
			>
				{selectedNews && (() => {
					const detailImages = selectedNews.images && selectedNews.images.length > 0
						? selectedNews.images
						: (selectedNews.image_url ? [selectedNews.image_url] : [getNewsImage(selectedNews, news.findIndex(n => n.id === selectedNews.id))]);
					const screenWidth = Dimensions.get("window").width;
					const readTime = getReadTime(selectedNews.content);

					const handleToggleReaction = async (emoji: string) => {
						if (!user) {
							Alert.alert("Reakcje kibica", "Zaloguj się, aby oddawać głos i reagować na aktualności!");
							return;
						}

						try {
							Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
						} catch (_) {}

						const userReacted = (myReactions[selectedNews.id] || []).includes(emoji);

						// Aktualizacja optymistyczna w UI
						setReactions((prev) => {
							const currentNews = prev[selectedNews.id] || {};
							const currentCount = currentNews[emoji] || 0;
							const newCount = userReacted ? Math.max(0, currentCount - 1) : currentCount + 1;
							return {
								...prev,
								[selectedNews.id]: {
									...currentNews,
									[emoji]: newCount,
								},
							};
						});

						setMyReactions((prev) => {
							const currentList = prev[selectedNews.id] || [];
							const newList = userReacted
								? currentList.filter((e) => e !== emoji)
								: [...currentList, emoji];
							return {
								...prev,
								[selectedNews.id]: newList,
							};
						});

						try {
							if (userReacted) {
								await supabase
									.from("news_reactions")
									.delete()
									.eq("news_id", selectedNews.id)
									.eq("user_id", user.id)
									.eq("emoji", emoji);
							} else {
								await supabase
									.from("news_reactions")
									.insert({
										news_id: selectedNews.id,
										user_id: user.id,
										emoji,
									});
							}
						} catch (err) {
							console.error("Error toggling reaction:", err);
						}
					};

					return (
						<View style={styles.articleModalOverlay}>
							<TouchableOpacity
								style={styles.articleModalBackdrop}
								activeOpacity={1}
								onPress={() => {
									setSelectedNews(null);
									setCarouselIndex(0);
								}}
							/>
							<View style={styles.articleModalSheet}>
								{/* Uchwyt do przeciągania */}
								<View style={styles.articleModalHandleWrap}>
									<View style={styles.articleModalHandle} />
								</View>

								{/* Top Bar: Zamknij, Tytuł klubowy, Udostępnij */}
								<View style={styles.articleModalNavBar}>
									<TouchableOpacity
										activeOpacity={0.7}
										onPress={() => {
											setSelectedNews(null);
											setCarouselIndex(0);
										}}
										style={styles.articleModalNavBtn}
									>
										<MaterialIcons name="keyboard-arrow-down" size={26} color={COLORS.textDark} />
									</TouchableOpacity>
									<View style={styles.articleModalNavCenter}>
										<Text style={styles.articleModalNavClubText}>GKS STRZEGOWO</Text>
									</View>
									<TouchableOpacity
										activeOpacity={0.7}
										onPress={() => handleShareNews(selectedNews)}
										style={styles.articleModalNavBtn}
									>
										<MaterialIcons name="share" size={20} color={COLORS.primary} />
									</TouchableOpacity>
								</View>

								{/* Główna treść czytnika */}
								<ScrollView
									style={styles.articleModalScrollContent}
									showsVerticalScrollIndicator={false}
									contentContainerStyle={{ paddingBottom: 40 }}
								>
									{/* Pełnoekranowa karuzela zdjęć */}
									<View style={styles.articleCarouselContainer}>
										<ScrollView
											horizontal
											pagingEnabled
											showsHorizontalScrollIndicator={false}
											onScroll={(e) => {
												const slide = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
												setCarouselIndex(slide);
											}}
											scrollEventThrottle={16}
										>
											{detailImages.map((imgUri, idx) => (
												<Image
													key={idx}
													source={{ uri: imgUri }}
													style={[styles.articleCarouselImage, { width: screenWidth }]}
													resizeMode="cover"
												/>
											))}
										</ScrollView>
										{detailImages.length > 1 && (
											<View style={styles.detailPagination}>
												{detailImages.map((_, idx) => (
													<View
														key={idx}
														style={[
															styles.detailPaginationDot,
															idx === carouselIndex && styles.detailPaginationDotActive,
														]}
													/>
												))}
											</View>
										)}
									</View>

									{/* Treść artykułu */}
									<View style={styles.articleContentWrap}>
										{/* Meta Top: Tag + Czas czytania */}
										<View style={styles.articleMetaTopRow}>
											<View style={styles.articleBadge}>
												<Text style={styles.articleBadgeText}>
													{selectedNews.is_important ? "🔥 WAŻNE" : selectedNews.is_first_team ? "⚽ I ZESPÓŁ" : "📢 KLUB"}
												</Text>
											</View>
											<Text style={styles.articleReadTimeText}>⏱️ {readTime} czytania</Text>
										</View>

										{/* Tytuł artykułu */}
										<Text style={styles.articleTitle}>{selectedNews.title}</Text>

										{/* Wiersz z autorem i datą */}
										<View style={styles.articleAuthorRow}>
											<View style={styles.articleAuthorAvatarWrap}>
												<MaterialCommunityIcons name="shield-account" size={18} color={COLORS.primary} />
											</View>
											<View style={{ flex: 1 }}>
												<Text style={styles.articleAuthorName}>Redakcja GKS Strzegowo</Text>
												<Text style={styles.articleDateText}>{formatDate(selectedNews.created_at)}</Text>
											</View>
										</View>

										{/* Teaser YouTube */}
										{selectedNews.youtube_url ? (
											<TouchableOpacity
												activeOpacity={0.88}
												style={styles.articleYoutubeBanner}
												onPress={() => {
													if (selectedNews.youtube_url) {
														Linking.openURL(selectedNews.youtube_url);
													}
												}}
											>
												<View style={styles.articleYoutubeIconCircle}>
													<MaterialCommunityIcons name="youtube" size={24} color="#FFFFFF" />
												</View>
												<View style={{ flex: 1 }}>
													<Text style={styles.articleYoutubeTitle}>Materiał wideo / Transmisja</Text>
													<Text style={styles.articleYoutubeSubtitle}>Dotknij, aby obejrzeć w serwisie YouTube</Text>
												</View>
												<MaterialIcons name="open-in-new" size={18} color="#94A3B8" />
											</TouchableOpacity>
										) : null}

										{/* Treść */}
										<Text style={styles.articleBodyText}>{selectedNews.content}</Text>

										{/* Sekcja Reakcji Kibiców */}
										<View style={styles.articleReactionsCard}>
											<View style={{ marginBottom: 12 }}>
												<Text style={styles.articleReactionsHeader}>Reakcje społeczności</Text>
												<Text style={styles.articleReactionsSubtitle}>Zostaw reakcję i wesprzyj drużynę!</Text>
											</View>
											<View style={styles.articleReactionsRow}>
												{[
													{ emoji: "⚽", label: "Gol" },
													{ emoji: "🔥", label: "Ogień" },
													{ emoji: "💪", label: "Walka" },
													{ emoji: "👍", label: "Super" },
													{ emoji: "❤️", label: "Klub" },
												].map(({ emoji, label }) => {
													const count = (reactions[selectedNews.id] && reactions[selectedNews.id][emoji]) || 0;
													const isMyReaction = (myReactions[selectedNews.id] || []).includes(emoji);
													return (
														<TouchableOpacity
															key={emoji}
															activeOpacity={0.75}
															style={[
																styles.articleReactionBtn,
																isMyReaction && styles.articleReactionBtnActive,
															]}
															onPress={() => handleToggleReaction(emoji)}
														>
															<Text style={styles.articleReactionEmoji}>{emoji}</Text>
															<Text style={[
																styles.articleReactionLabel,
																isMyReaction && styles.articleReactionLabelActive,
															]}>
																{label}
															</Text>
															{count > 0 && (
																<View style={[
																	styles.articleReactionCountBadge,
																	isMyReaction && styles.articleReactionCountBadgeActive,
																]}>
																	<Text style={[
																		styles.articleReactionCountText,
																		isMyReaction && styles.articleReactionCountTextActive,
																	]}>
																		{count}
																	</Text>
																</View>
															)}
														</TouchableOpacity>
													);
												})}
											</View>
										</View>

										{/* Przycisk Udostępnij */}
										<TouchableOpacity
											activeOpacity={0.85}
											style={styles.articleShareActionBtn}
											onPress={() => handleShareNews(selectedNews)}
										>
											<MaterialIcons name="share" size={18} color={COLORS.primary} />
											<Text style={styles.articleShareActionBtnText}>Udostępnij znajomym</Text>
										</TouchableOpacity>
									</View>
								</ScrollView>
							</View>
						</View>
					);
				})()}
			</Modal>

			{/* Modal dodawania/edycji aktualności */}
			<Portal>
				<Dialog
					visible={isAddNewsVisible}
					onDismiss={handleCancelNewsForm}
					style={styles.dialogContainer}
				>
					<Dialog.Title style={styles.dialogTitle}>
						{editNewsId !== null ? "Edytuj aktualność" : "Dodaj nową aktualność"}
					</Dialog.Title>
					<Dialog.Content style={styles.dialogContent}>
						<ScrollView
							style={styles.dialogScrollForm}
							showsVerticalScrollIndicator={true}
							keyboardShouldPersistTaps="handled"
						>
								<TextInput
									label="Tytuł aktualności"
									value={newsTitle}
									onChangeText={setNewsTitle}
									mode="outlined"
									style={styles.formInput}
									outlineColor={COLORS.border}
									activeOutlineColor={COLORS.primary}
									textColor={COLORS.textDark}
									left={<TextInput.Icon icon="format-title" color={COLORS.primary} />}
								/>
								<TextInput
									label="Link do YouTube (skrót / transmisja meczu)"
									value={newsYoutubeUrl}
									onChangeText={setNewsYoutubeUrl}
									mode="outlined"
									style={styles.formInput}
									outlineColor={COLORS.border}
									activeOutlineColor="#FF0000"
									textColor={COLORS.textDark}
									placeholder="https://www.youtube.com/watch?v=..."
									left={<TextInput.Icon icon="youtube" color="#FF0000" />}
								/>
								{renderEmojiSelector((emoji) => setNewsContent((prev) => prev + emoji))}
								<TextInput
									label="Treść aktualności"
									value={newsContent}
									onChangeText={setNewsContent}
									mode="outlined"
									multiline
									numberOfLines={5}
									style={styles.formInput}
									outlineColor={COLORS.border}
									activeOutlineColor={COLORS.primary}
									textColor={COLORS.textDark}
									left={<TextInput.Icon icon="text-subject" color={COLORS.primary} />}
								/>
							<Text style={styles.settingLabel}>Zdjęcia (maksymalnie 3):</Text>
							{imageUris.length > 0 && (
								<ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.multiImageRow}>
									{imageUris.map((uri, idx) => (
										<View key={idx} style={styles.multiImageThumbWrapper}>
											<Image source={{ uri }} style={styles.multiImageThumb} />
											<TouchableOpacity style={styles.multiImageRemoveBadge} onPress={() => removeImage(idx)}>
												<Text style={styles.multiImageBadgeText}>✕</Text>
											</TouchableOpacity>
										</View>
									))}
								</ScrollView>
							)}
							{imageUris.length < 3 && (
								<View style={styles.uploadZone}>
									<Text style={styles.uploadZoneTitle}>Dodaj zdjęcie do aktualności ({imageUris.length}/3)</Text>
									<Text style={styles.uploadZoneSubtitle}>Sugerowane wymiary 3:2 (JPG, PNG)</Text>
									<View style={styles.uploadZoneButtons}>
										<TouchableOpacity style={styles.uploadZoneBtn} onPress={takePhoto}>
											<MaterialIcons name="photo-camera" size={20} color={COLORS.primary} />
											<Text style={styles.uploadZoneBtnText}>Aparat</Text>
										</TouchableOpacity>
										<TouchableOpacity style={styles.uploadZoneBtn} onPress={pickImage}>
											<MaterialIcons name="photo-library" size={20} color={COLORS.primary} />
											<Text style={styles.uploadZoneBtnText}>Galeria</Text>
										</TouchableOpacity>
									</View>
								</View>
							)}
							{uploading && (
								<View style={styles.uploadingContainer}>
									<ActivityIndicator size="small" color={COLORS.primary} />
									<Text style={styles.uploadingText}>Wgrywanie zdjęcia na serwer...</Text>
								</View>
							)}
							<View style={styles.settingsGroup}>
								<View style={styles.settingRow}>
									<View style={styles.settingTextContainer}>
										<Text style={styles.settingLabel}>Główna drużyna (I Zespół)</Text>
										<Text style={styles.settingDescription}>Wyświetlaj oznaczenie o seniorach</Text>
									</View>
									<Switch
										value={newsIsFirstTeam}
										onValueChange={setNewsIsFirstTeam}
										color={COLORS.primary}
									/>
								</View>

								<View style={[styles.settingRow, { borderTopWidth: 1, borderColor: COLORS.border }]}>
									<View style={styles.settingTextContainer}>
										<Text style={styles.settingLabel}>Wiadomość najważniejsza</Text>
										<Text style={styles.settingDescription}>Przypnij ten news na samej górze</Text>
									</View>
									<Switch
										value={newsIsImportant}
										onValueChange={setNewsIsImportant}
										color={COLORS.primary}
									/>
								</View>
							</View>
						</ScrollView>
					</Dialog.Content>
					<Dialog.Actions style={styles.formActionsRow}>
						<Button
							mode="outlined"
							onPress={handleCancelNewsForm}
							style={styles.cancelBtn}
							textColor={COLORS.textLight}
							disabled={uploading}
							labelStyle={{ fontFamily: FONTS.bold }}
						>
							Anuluj
						</Button>
						<Button
							mode="contained"
							onPress={handleAddNews}
							style={styles.submitBtn}
							labelStyle={{ fontFamily: FONTS.bold, color: COLORS.white }}
							disabled={uploading}
						>
							{uploading ? "Zapisywanie..." : editNewsId !== null ? "Zapisz" : "Opublikuj"}
						</Button>
					</Dialog.Actions>
				</Dialog>
			</Portal>

			{/* Modal dodawania ogłoszeń */}
			<Portal>
				<Dialog
					visible={isAddAnnouncementVisible}
					onDismiss={() => setIsAddAnnouncementVisible(false)}
					style={styles.dialogContainer}
				>
					<Dialog.Title style={styles.dialogTitle}>Dodaj nowe ogłoszenie</Dialog.Title>
					<Dialog.Content style={styles.dialogContent}>
						<ScrollView
							style={styles.dialogScrollForm}
							showsVerticalScrollIndicator={true}
							keyboardShouldPersistTaps="handled"
						>
							<TextInput
								label="Tytuł ogłoszenia"
								value={announcementTitle}
								onChangeText={setAnnouncementTitle}
								mode="outlined"
								style={styles.formInput}
								outlineColor={COLORS.border}
								activeOutlineColor={COLORS.primary}
								textColor={COLORS.textDark}
								left={<TextInput.Icon icon="format-title" color={COLORS.textLight} />}
							/>
							{renderEmojiSelector((emoji) => setAnnouncementContent((prev) => prev + emoji))}
							<TextInput
								label="Treść ogłoszenia"
								value={announcementContent}
								onChangeText={setAnnouncementContent}
								mode="outlined"
								multiline
								numberOfLines={6}
								style={styles.formInput}
								outlineColor={COLORS.border}
								activeOutlineColor={COLORS.primary}
								textColor={COLORS.textDark}
								left={<TextInput.Icon icon="text-subject" color={COLORS.textLight} />}
							/>

							{(profile?.role === "admin" || profile?.role === "coach") && (
								<View style={styles.pickerContainer}>
									<Text style={styles.pickerLabel}>Odbiorcy (Możesz zaznaczyć wiele grup):</Text>
									{profile?.role === "coach" && getVisibleTeamsForAnnouncement().length === 0 ? (
										<Text style={{ color: COLORS.error, fontSize: 13, fontFamily: FONTS.bold, marginTop: 4 }}>
											Brak przypisanych grup. Skontaktuj się z administratorem.
										</Text>
									) : (
										<View>
											<TouchableOpacity
												style={styles.dropdownSelector}
												activeOpacity={0.8}
												onPress={() => setTeamMenuVisible(true)}
											>
												<MaterialIcons name="groups" size={22} color={COLORS.primary} />
												<Text style={styles.dropdownSelectorText}>
													{selectedTeamIds.length === 0
														? "Wszyscy (Ogłoszenie Ogólne)"
														: selectedTeamIds.length === 1
															? (teams.find(t => t.id.toString() === selectedTeamIds[0])?.name || "Wybrana grupa")
															: `${selectedTeamIds.length} wybrane grupy`}
												</Text>
												<MaterialIcons name="arrow-drop-down" size={26} color={COLORS.textLight} />
											</TouchableOpacity>

											{/* Modal wyboru grupy odbiorców z możliwością wyboru wielu */}
											<Portal>
												<Dialog
													visible={teamMenuVisible}
													onDismiss={() => setTeamMenuVisible(false)}
													style={styles.dialogContainer}
												>
													<Dialog.Title style={styles.dialogTitle}>Wybierz grupy odbiorców</Dialog.Title>
													<Dialog.Content style={{ paddingHorizontal: 16 }}>
														<ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
															{profile?.role === "admin" && (
																<TouchableOpacity
																	style={[
																		styles.dropdownOption,
																		selectedTeamIds.length === 0 && styles.dropdownOptionActive
																	]}
																	onPress={() => setSelectedTeamIds([])}
																>
																	<MaterialIcons name="public" size={20} color={selectedTeamIds.length === 0 ? COLORS.primary : COLORS.textLight} />
																	<Text style={[
																		styles.dropdownOptionText,
																		selectedTeamIds.length === 0 && styles.dropdownOptionTextActive
																	]}>
																		Wszyscy (Ogłoszenie Ogólne)
																	</Text>
																	{selectedTeamIds.length === 0 && <MaterialIcons name="check" size={20} color={COLORS.primary} />}
																</TouchableOpacity>
															)}

															{getVisibleTeamsForAnnouncement().map((t) => {
																const teamIdStr = t.id.toString();
																const isSelected = selectedTeamIds.includes(teamIdStr);
																return (
																	<TouchableOpacity
																		key={t.id}
																		style={[
																			styles.dropdownOption,
																			isSelected && styles.dropdownOptionActive
																		]}
																		onPress={() => {
																			setSelectedTeamIds((prev) =>
																				prev.includes(teamIdStr)
																					? prev.filter((id) => id !== teamIdStr)
																					: [...prev, teamIdStr]
																			);
																		}}
																	>
																		<MaterialIcons
																			name={isSelected ? "check-box" : "check-box-outline-blank"}
																			size={20}
																			color={isSelected ? COLORS.primary : COLORS.textLight}
																		/>
																		<Text style={[
																			styles.dropdownOptionText,
																			isSelected && styles.dropdownOptionTextActive
																		]}>
																			{t.name}
																		</Text>
																	</TouchableOpacity>
																);
															})}
														</ScrollView>
													</Dialog.Content>
													<Dialog.Actions>
														<Button
															mode="contained"
															onPress={() => setTeamMenuVisible(false)}
															labelStyle={{ fontFamily: FONTS.bold, color: COLORS.white }}
															style={{ backgroundColor: COLORS.primary }}
														>
															Zatwierdź
														</Button>
													</Dialog.Actions>
												</Dialog>
											</Portal>
										</View>
									)}
								</View>
							)}
						</ScrollView>
					</Dialog.Content>
					<Dialog.Actions style={styles.formActionsRow}>
						<Button
							mode="outlined"
							onPress={() => setIsAddAnnouncementVisible(false)}
							style={styles.cancelBtn}
							textColor={COLORS.textLight}
							labelStyle={{ fontFamily: FONTS.bold }}
						>
							Anuluj
						</Button>
						<Button
							mode="contained"
							onPress={handleAddAnnouncement}
							style={styles.submitBtn}
							labelStyle={{ fontFamily: FONTS.bold, color: COLORS.white }}
						>
							Dodaj
						</Button>
					</Dialog.Actions>
				</Dialog>
			</Portal>

			{/* Floating Action Button (FAB) dla Admina/Trenera */}
			{user && (profile?.role === "admin" || (profile?.role === "coach" && activeTab === "announcements")) && (
				<FAB
					icon="plus"
					style={[
						styles.fab,
						{
							position: "absolute",
							right: 18,
							bottom: Math.max(insets.bottom, 16) + 78,
							backgroundColor: COLORS.primary,
							borderRadius: 28,
							elevation: 8,
							shadowColor: "#000",
							shadowOffset: { width: 0, height: 4 },
							shadowOpacity: 0.25,
							shadowRadius: 8,
							zIndex: 99,
						},
					]}
					color={COLORS.white}
					onPress={() => {
						if (activeTab === "news") {
							setIsAddNewsVisible(true);
						} else {
							// Jeśli coach, przypisz automatycznie jego pierwszy prowadzony team_id
							if (profile?.role === "coach") {
								const coachTeamsList = teams.filter(t => t.coach_id === user?.id);
								if (coachTeamsList.length > 0) {
									setSelectedTeamIds([coachTeamsList[0].id.toString()]);
								} else {
									setSelectedTeamIds([]);
								}
							}
							setIsAddAnnouncementVisible(true);
						}
					}}
				/>
			)}

			{/* Modal pełnej listy sponsorów i partnerów */}
			<SponsorsFullModal
				visible={sponsorsModalVisible}
				onDismiss={() => setSponsorsModalVisible(false)}
				sponsors={sponsors}
			/>
		</ImageBackground>
	);
}


