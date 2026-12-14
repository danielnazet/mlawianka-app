import React, { useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Button, Card, IconButton, Text, Title } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProfileAccountCard } from "../../components/profile/ProfileAccountCard";
import {
	BecomeSponsorLink,
	SponsorProfileLinks,
} from "../../components/profile/SponsorProfileLinks";
import { useAuth } from "../../contexts/AuthContext";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { useLogout } from "../../hooks/useLogout";

export default function ProfileSettingsScreen() {
	const { user, profile } = useAuth();
	const { handleLogout, logoutLoading } = useLogout();
	const insets = useSafeAreaInsets();

	useEffect(() => {
		if (!user) {
			router.replace("/auth/login");
		}
	}, [user]);

	return (
		<View style={styles.screen}>
			<LinearGradient
				colors={[COLORS.primaryDark, COLORS.primary]}
				style={[styles.header, { paddingTop: insets.top + 6 }]}
			>
				<IconButton
					icon="arrow-left"
					iconColor={COLORS.white}
					accessibilityLabel="Wróć do profilu"
					onPress={() =>
						router.canGoBack() ? router.back() : router.replace("/profile")
					}
				/>
				<View style={styles.headerText}>
					<Title style={styles.headerTitle}>Ustawienia konta</Title>
					<Text style={styles.headerSubtitle}>
						Dane konta, powiadomienia i informacje o klubie
					</Text>
				</View>
			</LinearGradient>

			<ScrollView
				showsVerticalScrollIndicator={false}
				contentContainerStyle={styles.content}
			>
				<ProfileAccountCard profile={profile} userEmail={user?.email} />

				<Card style={styles.card}>
					<Card.Content style={styles.cardContent}>
						<View style={styles.sectionHeader}>
							<View style={styles.sectionIcon}>
								<MaterialCommunityIcons
									name="bell-outline"
									size={22}
									color={COLORS.primary}
								/>
							</View>
							<Text style={styles.sectionTitle}>Powiadomienia</Text>
						</View>
						<Text style={styles.bodyText}>
							Aplikacja korzysta z powiadomień o aktualnościach, meczach i
							wiadomościach. O zgodzie na ich wyświetlanie decydujesz w
							ustawieniach swojego telefonu.
						</Text>
						<Text style={styles.readOnlyText}>
							Na tym ekranie nie zmieniamy uprawnień systemowych.
						</Text>
					</Card.Content>
				</Card>

				<View style={styles.aboutSection}>
					<Text style={styles.aboutEyebrow}>Więcej o klubie</Text>
					<Text style={styles.aboutTitle}>O akademii i sponsorach</Text>
					<SponsorProfileLinks />
					<BecomeSponsorLink />
				</View>

				<Button
					mode="outlined"
					icon="logout"
					onPress={handleLogout}
					loading={logoutLoading}
					disabled={logoutLoading}
					textColor={COLORS.error}
					contentStyle={styles.logoutContent}
					style={styles.logoutButton}
					labelStyle={styles.logoutLabel}
				>
					Wyloguj się
				</Button>
				<Text style={styles.versionText}>GKS Strzegowo</Text>
			</ScrollView>
		</View>
	);
}

const styles = StyleSheet.create({
	screen: {
		flex: 1,
		backgroundColor: COLORS.background,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 8,
		paddingBottom: 14,
	},
	headerText: {
		flex: 1,
		paddingRight: 16,
	},
	headerTitle: {
		marginBottom: 0,
		color: COLORS.white,
		fontFamily: FONTS.extraBold,
		fontSize: 20,
	},
	headerSubtitle: {
		color: "rgba(255,255,255,0.78)",
		fontFamily: FONTS.regular,
		fontSize: 12,
	},
	content: {
		padding: 16,
		paddingBottom: 40,
	},
	card: {
		marginBottom: 14,
		borderRadius: 18,
		backgroundColor: COLORS.white,
		borderWidth: 1,
		borderColor: COLORS.border,
	},
	cardContent: {
		paddingVertical: 17,
	},
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		marginBottom: 10,
	},
	sectionIcon: {
		width: 38,
		height: 38,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 11,
		backgroundColor: COLORS.primaryLight,
		marginRight: 10,
	},
	sectionTitle: {
		color: COLORS.textDark,
		fontFamily: FONTS.extraBold,
		fontSize: 16,
	},
	bodyText: {
		color: COLORS.textDark,
		fontFamily: FONTS.regular,
		fontSize: 13,
		lineHeight: 19,
	},
	readOnlyText: {
		marginTop: 7,
		color: COLORS.textLight,
		fontFamily: FONTS.medium,
		fontSize: 11,
		lineHeight: 16,
	},
	aboutSection: {
		paddingTop: 5,
		marginBottom: 8,
	},
	aboutEyebrow: {
		color: COLORS.primary,
		fontFamily: FONTS.bold,
		fontSize: 11,
		textTransform: "uppercase",
		letterSpacing: 0.6,
	},
	aboutTitle: {
		marginTop: 2,
		color: COLORS.textDark,
		fontFamily: FONTS.extraBold,
		fontSize: 17,
	},
	logoutButton: {
		marginTop: 4,
		borderRadius: 12,
		borderColor: "rgba(239,68,68,0.55)",
	},
	logoutContent: {
		minHeight: 50,
	},
	logoutLabel: {
		fontFamily: FONTS.bold,
	},
	versionText: {
		marginTop: 16,
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 11,
		textAlign: "center",
	},
});
