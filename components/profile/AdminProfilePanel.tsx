import React from "react";
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Button, Text } from "react-native-paper";
import { router } from "expo-router";

import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { useAdminDashboard } from "../../hooks/useAdminDashboard";
import { formatCurrency, formatPeriodMonth } from "../../lib/payments";

type AdminProfilePanelProps = {
	dashboard: ReturnType<typeof useAdminDashboard>;
};

type AdminModule = {
	path:
		| "/admin/manage_payments"
		| "/admin/manage_members"
		| "/admin/manage_teams"
		| "/admin/manage_coaches"
		| "/admin/manage_sponsors";
	icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
	title: string;
	description: string;
	iconColor: string;
	priority?: boolean;
};

const adminModules: AdminModule[] = [
	{
		path: "/admin/manage_payments",
		icon: "wallet-outline",
		title: "Płatności",
		description: "Składki, wpłaty i zaległości",
		iconColor: COLORS.success,
		priority: true,
	},
	{
		path: "/admin/manage_members",
		icon: "account-group",
		title: "Członkowie",
		description: "Zawodnicy, rodzice i grupy",
		iconColor: COLORS.primary,
		priority: true,
	},
	{
		path: "/admin/manage_teams",
		icon: "shield-plus",
		title: "Grupy",
		description: "Skład i trener prowadzący",
		iconColor: COLORS.primary,
		priority: true,
	},
	{
		path: "/admin/manage_coaches",
		icon: "account-tie",
		title: "Trenerzy",
		description: "Kadry i przypisane grupy",
		iconColor: "#7c3aed",
	},
	{
		path: "/admin/manage_sponsors",
		icon: "handshake",
		title: "Sponsorzy",
		description: "Partnerzy i pakiety",
		iconColor: "#d97706",
	},
];

const capitalize = (value: string) =>
	value.charAt(0).toUpperCase() + value.slice(1);

function ModuleGrid({ modules }: { modules: AdminModule[] }) {
	return (
		<View style={styles.moduleGrid}>
			{modules.map((module) => (
				<Pressable
					accessibilityHint={module.description}
					accessibilityLabel={`Otwórz moduł ${module.title}`}
					accessibilityRole="button"
					key={module.path}
					onPress={() => router.push(module.path)}
					style={({ pressed }) => [
						styles.moduleCard,
						pressed && styles.pressed,
					]}
				>
					<View
						style={[
							styles.moduleIcon,
							{ backgroundColor: `${module.iconColor}18` },
						]}
					>
						<MaterialCommunityIcons
							name={module.icon}
							size={25}
							color={module.iconColor}
						/>
					</View>
					<Text style={styles.moduleTitle}>{module.title}</Text>
					<Text style={styles.moduleDescription}>{module.description}</Text>
					<MaterialCommunityIcons
						name="arrow-right"
						size={18}
						color={COLORS.textLight}
						style={styles.moduleArrow}
					/>
				</Pressable>
			))}
		</View>
	);
}

export function AdminProfilePanel({ dashboard }: AdminProfilePanelProps) {
	const { stats, loading, refreshing, error, refresh } = dashboard;
	const periodLabel = stats
		? capitalize(formatPeriodMonth(stats.periodMonth))
		: null;
	const hasAttentionIssues =
		stats !== null &&
		(stats.playersWithoutTeam > 0 || stats.outstandingFees > 0);

	return (
		<View style={styles.panel}>
			<View style={styles.header}>
				<View>
					<Text style={styles.heading}>Dashboard administratora</Text>
					<Text style={styles.description}>
						{periodLabel ? `Podsumowanie: ${periodLabel}` : "Podsumowanie bieżącego miesiąca"}
					</Text>
				</View>
				<View style={styles.periodIcon}>
					<MaterialCommunityIcons
						name="calendar-month"
						size={24}
						color={COLORS.primary}
					/>
				</View>
			</View>

			{loading && (
				<View accessibilityLiveRegion="polite" style={styles.stateCard}>
					<ActivityIndicator size="large" color={COLORS.primary} />
					<Text style={styles.stateTitle}>Wczytywanie danych…</Text>
					<Text style={styles.stateDescription}>
						Przygotowujemy statystyki bieżącego miesiąca.
					</Text>
				</View>
			)}

			{!loading && error && (
				<View accessibilityLiveRegion="polite" style={styles.errorCard}>
					<MaterialCommunityIcons
						name="alert-circle-outline"
						size={30}
						color={COLORS.error}
					/>
					<Text style={styles.errorTitle}>{error}</Text>
					<Text style={styles.errorDescription}>
						Statystyki nie są dostępne, dopóki dane nie zostaną pobrane poprawnie.
					</Text>
					<Button
						accessibilityLabel="Ponów pobieranie dashboardu"
						loading={refreshing}
						mode="outlined"
						onPress={() => void refresh()}
						style={styles.retryButton}
					>
						Spróbuj ponownie
					</Button>
				</View>
			)}

			{!loading && !error && stats && (
				<>
					<View style={styles.statsGrid}>
						<View style={styles.statCard}>
							<MaterialCommunityIcons
								name="account-multiple"
								size={22}
								color={COLORS.primary}
							/>
							<Text style={styles.statValue}>{stats.activePlayers}</Text>
							<Text style={styles.statLabel}>Aktywni zawodnicy</Text>
						</View>
						<View style={styles.statCard}>
							<MaterialCommunityIcons
								name="shield-account"
								size={22}
								color={COLORS.success}
							/>
							<Text style={styles.statValue}>{stats.activeTeams}</Text>
							<Text style={styles.statLabel}>Aktywne grupy</Text>
						</View>
						<View style={styles.statCard}>
							<MaterialCommunityIcons
								name="cash-multiple"
								size={22}
								color={COLORS.success}
							/>
							<Text style={styles.statValue}>
								{formatCurrency(stats.paidCents)}
							</Text>
							<Text style={styles.statLabel}>Wpłaty w miesiącu</Text>
						</View>
						<View style={styles.statCard}>
							<MaterialCommunityIcons
								name="clock-alert-outline"
								size={22}
								color="#d97706"
							/>
							<Text style={styles.statValue}>{stats.outstandingFees}</Text>
							<Text style={styles.statLabel}>Zaległe składki</Text>
							<Text style={styles.statHint}>Nieopłacone lub częściowe</Text>
						</View>
					</View>

					<View style={styles.attentionSection}>
						<View style={styles.sectionHeader}>
							<View style={styles.sectionTitleRow}>
								<MaterialCommunityIcons
									name={hasAttentionIssues ? "bell-ring-outline" : "check-circle-outline"}
									size={21}
									color={hasAttentionIssues ? "#d97706" : COLORS.success}
								/>
								<Text style={styles.sectionTitle}>Wymaga uwagi</Text>
							</View>
						</View>

						{hasAttentionIssues ? (
							<View style={styles.attentionList}>
								{stats.playersWithoutTeam > 0 && (
									<Pressable
										accessibilityRole="button"
										accessibilityLabel="Zarządzaj zawodnikami bez przypisanej grupy"
										onPress={() => router.push("/admin/manage_members")}
										style={({ pressed }) => [
											styles.attentionRow,
											pressed && styles.pressed,
										]}
									>
										<View style={styles.attentionText}>
											<Text style={styles.attentionTitle}>
												{stats.playersWithoutTeam}{" "}
												{stats.playersWithoutTeam === 1
													? "zawodnik bez grupy"
													: "zawodników bez grupy"}
											</Text>
											<Text style={styles.attentionDescription}>
												Przypisz zawodników do odpowiednich grup
											</Text>
										</View>
										<MaterialCommunityIcons
											name="chevron-right"
											size={22}
											color={COLORS.textLight}
										/>
									</Pressable>
								)}
								{stats.outstandingFees > 0 && (
									<Pressable
										accessibilityRole="button"
										accessibilityLabel="Przejdź do ewidencji zaległych składek"
										onPress={() => router.push("/admin/manage_payments")}
										style={({ pressed }) => [
											styles.attentionRow,
											pressed && styles.pressed,
										]}
									>
										<View style={styles.attentionText}>
											<Text style={styles.attentionTitle}>
												{stats.outstandingFees}{" "}
												{stats.outstandingFees === 1
													? "składka do uregulowania"
													: "składek do uregulowania"}
											</Text>
											<Text style={styles.attentionDescription}>
												Sprawdź ewidencję nieopłaconych i częściowych wpłat
											</Text>
										</View>
										<MaterialCommunityIcons
											name="chevron-right"
											size={22}
											color={COLORS.textLight}
										/>
									</Pressable>
								)}
							</View>
						) : (
							<View style={styles.emptyAttention}>
								<MaterialCommunityIcons
									name="check-decagram-outline"
									size={30}
									color={COLORS.success}
								/>
								<Text style={styles.emptyAttentionTitle}>Wszystko pod kontrolą</Text>
								<Text style={styles.emptyAttentionDescription}>
									Brak zawodników bez grupy i brak zaległych składek.
								</Text>
							</View>
						)}
					</View>
				</>
			)}

			<View style={styles.modulesSection}>
				<Text style={styles.sectionTitle}>Najważniejsze moduły</Text>
				<ModuleGrid modules={adminModules.filter((module) => module.priority)} />
				<Text style={[styles.sectionTitle, styles.remainingTitle]}>
					Pozostałe moduły
				</Text>
				<ModuleGrid modules={adminModules.filter((module) => !module.priority)} />
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	panel: {
		backgroundColor: COLORS.white,
		borderRadius: 20,
		padding: 16,
		marginBottom: 20,
		borderWidth: 1,
		borderColor: "#bfdbfe",
		shadowColor: "#0f172a",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.06,
		shadowRadius: 12,
		elevation: 2,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
		marginBottom: 16,
	},
	heading: {
		color: COLORS.textDark,
		fontSize: 18,
		fontFamily: FONTS.extraBold,
	},
	description: {
		color: COLORS.textLight,
		fontSize: 13,
		marginTop: 3,
		fontFamily: FONTS.regular,
	},
	periodIcon: {
		width: 44,
		height: 44,
		borderRadius: 13,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: COLORS.primaryLight,
	},
	stateCard: {
		alignItems: "center",
		minHeight: 150,
		justifyContent: "center",
		padding: 20,
		borderRadius: 16,
		backgroundColor: "#f8fafc",
		borderWidth: 1,
		borderColor: COLORS.border,
		marginBottom: 16,
	},
	stateTitle: {
		marginTop: 10,
		color: COLORS.textDark,
		fontFamily: FONTS.bold,
		fontSize: 15,
	},
	stateDescription: {
		marginTop: 4,
		maxWidth: 250,
		textAlign: "center",
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 12,
		lineHeight: 17,
	},
	errorCard: {
		alignItems: "center",
		padding: 18,
		borderRadius: 16,
		backgroundColor: "#fef2f2",
		borderWidth: 1,
		borderColor: "#fecaca",
		marginBottom: 16,
	},
	errorTitle: {
		marginTop: 10,
		color: "#b91c1c",
		fontFamily: FONTS.bold,
		fontSize: 15,
		textAlign: "center",
	},
	errorDescription: {
		marginTop: 4,
		color: "#991b1b",
		fontFamily: FONTS.regular,
		fontSize: 12,
		lineHeight: 17,
		textAlign: "center",
	},
	retryButton: {
		marginTop: 12,
	},
	statsGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 10,
		marginBottom: 18,
	},
	statCard: {
		width: "48%",
		minHeight: 126,
		flexGrow: 1,
		padding: 14,
		borderRadius: 15,
		backgroundColor: "#f8fafc",
		borderWidth: 1,
		borderColor: COLORS.border,
	},
	statValue: {
		marginTop: 10,
		color: COLORS.textDark,
		fontSize: 21,
		fontFamily: FONTS.extraBold,
		flexShrink: 1,
	},
	statLabel: {
		marginTop: 3,
		color: COLORS.textDark,
		fontFamily: FONTS.bold,
		fontSize: 12,
		lineHeight: 16,
	},
	statHint: {
		marginTop: 2,
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 10.5,
		lineHeight: 14,
	},
	attentionSection: {
		marginBottom: 18,
	},
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 10,
	},
	sectionTitleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	sectionTitle: {
		color: COLORS.textDark,
		fontSize: 15,
		fontFamily: FONTS.extraBold,
	},
	attentionList: {
		gap: 8,
	},
	attentionRow: {
		minHeight: 72,
		flexDirection: "row",
		alignItems: "center",
		padding: 13,
		borderRadius: 14,
		backgroundColor: "#fffbeb",
		borderWidth: 1,
		borderColor: "#fde68a",
	},
	attentionText: {
		flex: 1,
		paddingRight: 8,
	},
	attentionTitle: {
		color: "#92400e",
		fontFamily: FONTS.bold,
		fontSize: 13,
	},
	attentionDescription: {
		marginTop: 3,
		color: "#78350f",
		fontFamily: FONTS.regular,
		fontSize: 11.5,
		lineHeight: 16,
	},
	emptyAttention: {
		alignItems: "center",
		paddingVertical: 18,
		paddingHorizontal: 16,
		borderRadius: 14,
		backgroundColor: "#f0fdf4",
		borderWidth: 1,
		borderColor: "#bbf7d0",
	},
	emptyAttentionTitle: {
		marginTop: 8,
		color: "#166534",
		fontFamily: FONTS.bold,
		fontSize: 14,
	},
	emptyAttentionDescription: {
		marginTop: 3,
		color: "#15803d",
		fontFamily: FONTS.regular,
		fontSize: 11.5,
		lineHeight: 16,
		textAlign: "center",
	},
	modulesSection: {
		marginTop: 2,
	},
	remainingTitle: {
		marginTop: 16,
		marginBottom: 10,
	},
	moduleGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 10,
		marginTop: 10,
	},
	moduleCard: {
		position: "relative",
		width: "48%",
		flexGrow: 1,
		minHeight: 132,
		padding: 13,
		paddingBottom: 30,
		borderRadius: 15,
		backgroundColor: "#f8fafc",
		borderWidth: 1,
		borderColor: COLORS.border,
	},
	pressed: {
		opacity: 0.7,
		transform: [{ scale: 0.99 }],
	},
	moduleIcon: {
		width: 42,
		height: 42,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 9,
	},
	moduleTitle: {
		color: COLORS.textDark,
		fontFamily: FONTS.extraBold,
		fontSize: 14,
	},
	moduleDescription: {
		marginTop: 3,
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 11.5,
		lineHeight: 16,
	},
	moduleArrow: {
		position: "absolute",
		right: 12,
		bottom: 10,
	},
});
