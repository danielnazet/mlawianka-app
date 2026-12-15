import React, { useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Image,
	KeyboardAvoidingView,
	Modal,
	Platform,
	ScrollView,
	TouchableOpacity,
	View,
} from "react-native";
import { Button, SegmentedButtons, Switch, Text, TextInput } from "react-native-paper";
import { MaterialIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import { SafeAreaView } from "react-native-safe-area-context";

import { styles } from "../../css/news";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { supabase } from "../../lib/supabase";
import {
	logPushNotificationError,
	sendExpoPushNotification,
} from "../../lib/notifications";
import type { NewsItem, Team } from "../../types";

const MAX_IMAGES = 3;
const EMOJI_LIST = ["⚽", "📢", "🏆", "🚨", "📌", "🗓️", "🥇", "🥈", "🥉", "💪", "🔥", "🧤", "🎯", "👍", "⭐", "❓", "❗", "💬", "❤️", "🙌"];

type NewsEditorProps = {
	visible: boolean;
	newsItem: NewsItem | null;
	teams: Team[];
	onDismiss: () => void;
	onSaved: () => void;
};

export default function NewsEditor({ visible, newsItem, teams, onDismiss, onSaved }: NewsEditorProps) {
	if (!visible) return null;

	return (
		<NewsEditorDialog
			key={newsItem?.id ?? "new"}
			newsItem={newsItem}
			teams={teams}
			onDismiss={onDismiss}
			onSaved={onSaved}
		/>
	);
}

function NewsEditorDialog({
	newsItem,
	teams,
	onDismiss,
	onSaved,
}: Omit<NewsEditorProps, "visible">) {
	const [title, setTitle] = useState(newsItem?.title || "");
	const [content, setContent] = useState(newsItem?.content || "");
	const [imageUris, setImageUris] = useState<string[]>(() =>
		newsItem?.images?.length
			? newsItem.images.slice(0, MAX_IMAGES)
			: newsItem?.image_url
				? [newsItem.image_url]
				: []
	);
	const [isImportant, setIsImportant] = useState(newsItem?.is_important || false);
	const [isPublic, setIsPublic] = useState(newsItem?.is_public ?? false);
	const [audienceMode, setAudienceMode] = useState<"all" | "teams">(
		!newsItem?.is_public && newsItem?.target_team_ids?.length ? "teams" : "all"
	);
	const [targetTeamIds, setTargetTeamIds] = useState<number[]>(newsItem?.target_team_ids ?? []);
	const [youtubeUrl, setYoutubeUrl] = useState(newsItem?.youtube_url || "");
	const [saving, setSaving] = useState(false);

	const closeEditor = () => {
		if (!saving) onDismiss();
	};

	const addImagesFromLibrary = async () => {
		if (imageUris.length >= MAX_IMAGES) {
			Alert.alert("Limit zdjęć", `Możesz dodać maksymalnie ${MAX_IMAGES} zdjęcia.`);
			return;
		}

		const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (!permissionResult.granted) {
			Alert.alert("Brak uprawnień", "Wymagane jest zezwolenie na dostęp do galerii.");
			return;
		}

		const result = await ImagePicker.launchImageLibraryAsync({
			mediaTypes: ImagePicker.MediaTypeOptions.Images,
			allowsEditing: false,
			quality: 0.8,
			allowsMultipleSelection: true,
			selectionLimit: MAX_IMAGES - imageUris.length,
		});

		if (!result.canceled && result.assets.length > 0) {
			const picked = result.assets.map((asset) => asset.uri);
			setImageUris((current) => [...current, ...picked].slice(0, MAX_IMAGES));
		}
	};

	const addImageFromCamera = async () => {
		if (imageUris.length >= MAX_IMAGES) {
			Alert.alert("Limit zdjęć", `Możesz dodać maksymalnie ${MAX_IMAGES} zdjęcia.`);
			return;
		}

		const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
		if (!permissionResult.granted) {
			Alert.alert("Brak uprawnień", "Wymagane jest zezwolenie na dostęp do aparatu.");
			return;
		}

		const result = await ImagePicker.launchCameraAsync({
			mediaTypes: ImagePicker.MediaTypeOptions.Images,
			allowsEditing: false,
			quality: 0.8,
		});

		if (!result.canceled && result.assets[0]?.uri) {
			setImageUris((current) => [...current, result.assets[0].uri].slice(0, MAX_IMAGES));
		}
	};

	const uploadImage = async (uri: string): Promise<string> => {
		let arrayBuffer: ArrayBuffer;

		if (Platform.OS === "web") {
			const response = await fetch(uri);
			arrayBuffer = await (await response.blob()).arrayBuffer();
		} else {
			const base64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" });
			arrayBuffer = decode(base64);
		}

		const fileExt = uri.split(".").pop() || "jpg";
		const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
		const { error } = await supabase.storage
			.from("news-images")
			.upload(fileName, arrayBuffer, {
				contentType: `image/${fileExt === "png" ? "png" : "jpeg"}`,
				upsert: true,
			});

		if (error) throw error;

		const { data } = supabase.storage.from("news-images").getPublicUrl(fileName);
		return data.publicUrl;
	};

	const saveNews = async () => {
		const trimmedTitle = title.trim();
		const trimmedContent = content.trim();

		if (!trimmedTitle || !trimmedContent) {
			Alert.alert("Brak danych", "Tytuł i treść są wymagane.");
			return;
		}
		if (!isPublic && audienceMode === "teams" && targetTeamIds.length === 0) {
			Alert.alert("Brak odbiorców", "Wybierz co najmniej jedną grupę.");
			return;
		}

		try {
			setSaving(true);
			const uploadedUrls: string[] = [];

			for (const uri of imageUris) {
				const isLocalImage = ["file://", "ph://", "content://", "blob:"].some((prefix) =>
					uri.startsWith(prefix)
				);
				uploadedUrls.push(isLocalImage ? await uploadImage(uri) : uri);
			}

			const newsData = {
				title: trimmedTitle,
				content: trimmedContent,
				image_url: uploadedUrls[0] || null,
				images: uploadedUrls,
				is_important: isImportant,
				is_public: isPublic,
				youtube_url: youtubeUrl.trim() || null,
				target_team_ids: isPublic || audienceMode === "all" ? null : targetTeamIds,
			};

			if (newsItem) {
				const { error } = await supabase
					.from("news")
					.update(newsData)
					.eq("id", newsItem.id);
				if (error) throw error;
			} else {
				const { error } = await supabase.from("news").insert([newsData]);
				if (error) throw error;

				void sendExpoPushNotification({
					title: isImportant ? `🔥 ${trimmedTitle}` : `⚽ ${trimmedTitle}`,
					body: trimmedContent.slice(0, 140) + (trimmedContent.length > 140 ? "..." : ""),
					data: { screen: "/news", tab: "news" },
					targetTeamIds: isPublic || audienceMode === "all" ? null : targetTeamIds,
					isImportant,
				}).catch((error) => {
					logPushNotificationError(error);
					Alert.alert(
						"Aktualność zapisana",
						"Nie udało się dostarczyć części lub wszystkich powiadomień push.",
					);
				});
			}

			onSaved();
		} catch (error) {
			console.error("Error saving news:", error);
			const message = error instanceof Error ? error.message : String(error);
			Alert.alert("Błąd", `Błąd podczas zapisywania aktualności: ${message}`);
		} finally {
			setSaving(false);
		}
	};

	const insertEmoji = (emoji: string) => {
		setContent((current) => current + emoji);
	};

	return (
		<Modal
			visible
			transparent
			animationType="slide"
			statusBarTranslucent
			onRequestClose={closeEditor}
		>
			<KeyboardAvoidingView
				style={styles.editorBackdrop}
				behavior={Platform.OS === "ios" ? "padding" : undefined}
			>
				<SafeAreaView style={styles.editorSheet} edges={["top", "bottom"]}>
					<View style={styles.editorHeader}>
						<View style={styles.editorHeaderText}>
							<Text style={styles.editorEyebrow}>AKTUALNOŚCI</Text>
							<Text style={styles.editorTitle}>
								{newsItem ? "Edytuj aktualność" : "Nowa aktualność"}
							</Text>
						</View>
						<TouchableOpacity
							onPress={closeEditor}
							disabled={saving}
							accessibilityRole="button"
							accessibilityLabel="Zamknij edytor aktualności"
							style={styles.editorCloseButton}
						>
							<MaterialIcons name="close" size={24} color={COLORS.textDark} />
						</TouchableOpacity>
					</View>
					<ScrollView
						style={styles.editorScroll}
						contentContainerStyle={styles.editorScrollContent}
						showsVerticalScrollIndicator
						keyboardShouldPersistTaps="handled"
					>
						<View style={styles.audienceSection}>
							<Text style={styles.newsEditorOptionsTitle}>Odbiorcy</Text>
							<Text style={styles.audienceDescription}>
								Wybierz, czy aktualność ma trafić do całej akademii, czy tylko do konkretnych grup.
							</Text>
							<SegmentedButtons
								value={audienceMode}
								onValueChange={(value) => setAudienceMode(value as "all" | "teams")}
								buttons={[
									{ value: "all", label: "Cała akademia", icon: "account-group-outline" },
									{ value: "teams", label: "Wybrane grupy", icon: "account-multiple-outline", disabled: isPublic },
								]}
								style={styles.audienceButtons}
							/>
							{isPublic && (
								<Text style={styles.audienceHint}>
									Publiczna aktualność jest kierowana do całej akademii i pozostaje dostępna także bez logowania.
								</Text>
							)}
							{!isPublic && audienceMode === "teams" && (
								<View style={styles.teamSelector}>
									{teams.length > 0 ? (
										<View style={styles.teamChipGrid}>
											{teams.map((team) => {
												const selected = targetTeamIds.includes(team.id);
												return (
													<TouchableOpacity
														key={team.id}
														activeOpacity={0.8}
														accessibilityRole="checkbox"
														accessibilityState={{ checked: selected }}
														style={[styles.audienceTeamChip, selected && styles.audienceTeamChipSelected]}
														onPress={() => setTargetTeamIds((current) =>
															selected
																? current.filter((id) => id !== team.id)
																: [...current, team.id]
														)}
													>
														<MaterialIcons
															name={selected ? "check-circle" : "radio-button-unchecked"}
															size={18}
															color={selected ? COLORS.primary : COLORS.textLight}
														/>
														<Text
															style={[
																styles.audienceTeamChipText,
																selected && styles.audienceTeamChipTextSelected,
															]}
														>
															{team.name}
														</Text>
													</TouchableOpacity>
												);
											})}
										</View>
									) : (
										<Text style={styles.audienceEmpty}>Brak aktywnych grup do wyboru.</Text>
									)}
									{targetTeamIds.length === 0 && (
										<Text style={styles.audienceError}>Wybierz co najmniej jedną grupę.</Text>
									)}
								</View>
							)}
						</View>

						<TextInput
							label="Tytuł aktualności"
							value={title}
							onChangeText={setTitle}
							mode="outlined"
							style={styles.formInput}
							outlineColor={COLORS.border}
							activeOutlineColor={COLORS.primary}
							textColor={COLORS.textDark}
							left={<TextInput.Icon icon="format-title" color={COLORS.primary} />}
						/>
						<TextInput
							label="Treść aktualności"
							value={content}
							onChangeText={setContent}
							mode="outlined"
							multiline
							numberOfLines={6}
							style={styles.formInput}
							outlineColor={COLORS.border}
							activeOutlineColor={COLORS.primary}
							textColor={COLORS.textDark}
							left={<TextInput.Icon icon="text-subject" color={COLORS.primary} />}
						/>

						<View style={styles.emojiBarContainer}>
							<Text style={styles.emojiBarLabel}>Dodaj emotkę do treści:</Text>
							<ScrollView
								horizontal
								showsHorizontalScrollIndicator={false}
								keyboardShouldPersistTaps="handled"
								style={styles.emojiRowScroll}
							>
								{EMOJI_LIST.map((emoji) => (
									<TouchableOpacity
										key={emoji}
										activeOpacity={0.7}
										style={styles.emojiGridChip}
										onPress={() => insertEmoji(emoji)}
									>
										<Text style={styles.emojiText}>{emoji}</Text>
									</TouchableOpacity>
								))}
							</ScrollView>
						</View>

						<Text style={styles.settingLabel}>Zdjęcia (maksymalnie {MAX_IMAGES})</Text>
						{imageUris.length > 0 && (
							<ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.multiImageRow}>
								{imageUris.map((uri, index) => (
									<View key={`${uri}-${index}`} style={styles.multiImageThumbWrapper}>
										<Image source={{ uri }} style={styles.multiImageThumb} />
										<TouchableOpacity
											style={styles.multiImageRemoveBadge}
											onPress={() => setImageUris((current) =>
												current.filter((_, imageIndex) => imageIndex !== index)
											)}
										>
											<Text style={styles.multiImageBadgeText}>✕</Text>
										</TouchableOpacity>
									</View>
								))}
							</ScrollView>
						)}
						{imageUris.length < MAX_IMAGES && (
							<View style={styles.uploadZone}>
								<Text style={styles.uploadZoneTitle}>
									Dodaj zdjęcie do aktualności ({imageUris.length}/{MAX_IMAGES})
								</Text>
								<Text style={styles.uploadZoneSubtitle}>Sugerowane wymiary 3:2 (JPG, PNG)</Text>
								<View style={styles.uploadZoneButtons}>
									<TouchableOpacity style={styles.uploadZoneBtn} onPress={addImageFromCamera}>
										<MaterialIcons name="photo-camera" size={20} color={COLORS.primary} />
										<Text style={styles.uploadZoneBtnText}>Aparat</Text>
									</TouchableOpacity>
									<TouchableOpacity style={styles.uploadZoneBtn} onPress={addImagesFromLibrary}>
										<MaterialIcons name="photo-library" size={20} color={COLORS.primary} />
										<Text style={styles.uploadZoneBtnText}>Galeria</Text>
									</TouchableOpacity>
								</View>
							</View>
						)}
						{saving && (
							<View style={styles.uploadingContainer}>
								<ActivityIndicator size="small" color={COLORS.primary} />
								<Text style={styles.uploadingText}>Wgrywanie zdjęć i zapisywanie...</Text>
							</View>
						)}

						<View style={styles.newsEditorOptions}>
							<Text style={styles.newsEditorOptionsTitle}>Opcje dodatkowe</Text>
							<View style={styles.visibilitySetting}>
								<Text style={styles.settingLabel}>Widoczność aktualności</Text>
								<Text style={styles.settingDescription}>
									Publiczny wpis mogą czytać także osoby niezalogowane. Domyślnie aktualność jest widoczna tylko dla akademii.
								</Text>
								<SegmentedButtons
									value={isPublic ? "public" : "academy"}
									onValueChange={(value) => {
										const nextIsPublic = value === "public";
										setIsPublic(nextIsPublic);
										if (nextIsPublic) setAudienceMode("all");
									}}
									buttons={[
										{ value: "academy", label: "Tylko dla akademii", icon: "shield-lock-outline" },
										{ value: "public", label: "Publiczny", icon: "earth" },
									]}
									style={styles.visibilityButtons}
								/>
							</View>
							<TextInput
								label="Link do YouTube (opcjonalnie)"
								value={youtubeUrl}
								onChangeText={setYoutubeUrl}
								mode="outlined"
								style={styles.formInput}
								outlineColor={COLORS.border}
								activeOutlineColor="#FF0000"
								textColor={COLORS.textDark}
								placeholder="https://www.youtube.com/watch?v=..."
								left={<TextInput.Icon icon="youtube" color="#FF0000" />}
							/>
							<View style={styles.settingRow}>
								<View style={styles.settingTextContainer}>
									<Text style={styles.settingLabel}>Ważna aktualność</Text>
									<Text style={styles.settingDescription}>Wyróżnij i pokaż przed nowszymi wpisami</Text>
								</View>
								<Switch value={isImportant} onValueChange={setIsImportant} color={COLORS.primary} />
							</View>
						</View>
					</ScrollView>
					<View style={styles.editorActions}>
						<Button
							mode="outlined"
							onPress={closeEditor}
							style={styles.cancelBtn}
							textColor={COLORS.textLight}
							disabled={saving}
							labelStyle={{ fontFamily: FONTS.bold }}
						>
							Anuluj
						</Button>
						<Button
							mode="contained"
							onPress={saveNews}
							style={styles.submitBtn}
							labelStyle={{ fontFamily: FONTS.bold, color: COLORS.white }}
							disabled={saving}
						>
							{saving ? "Zapisywanie..." : newsItem ? "Zapisz" : "Opublikuj"}
						</Button>
					</View>
				</SafeAreaView>
			</KeyboardAvoidingView>
		</Modal>
	);
}
