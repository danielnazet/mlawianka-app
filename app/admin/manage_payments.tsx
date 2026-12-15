import React, { useMemo, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	ScrollView,
	StyleSheet,
	View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import {
	Button,
	Card,
	IconButton,
	SegmentedButtons,
	Text,
	Title,
} from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PaymentEditorDialog } from "../../components/payments/PaymentEditorDialog";
import { PaymentSettingsCard } from "../../components/payments/PaymentSettingsCard";
import { useAuth } from "../../contexts/AuthContext";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { useAdminPayments } from "../../hooks/useAdminPayments";
import {
	formatCurrency,
	formatDate,
	formatPeriodMonth,
	getPaymentStatus,
	getPaymentStatusLabel,
	shiftPeriodMonth,
} from "../../lib/payments";
import { PaymentStatus, PlayerMonthlyFee } from "../../types/payment";

type StatusFilter = PaymentStatus | "all";

const statusColors: Record<PaymentStatus, string> = {
	unpaid: COLORS.error,
	partial: "#d97706",
	paid: COLORS.success,
};

function getErrorMessage(error: unknown, fallback: string): string {
	return typeof error === "object" &&
		error !== null &&
		"message" in error &&
		typeof error.message === "string"
		? error.message
		: fallback;
}

function getTeamName(fee: PlayerMonthlyFee): string {
	return fee.player?.team?.name ?? "Bez grupy";
}

export default function ManagePaymentsScreen() {
	const { profile } = useAuth();
	const insets = useSafeAreaInsets();
	const { playerId } = useLocalSearchParams<{ playerId?: string | string[] }>();
	const selectedPlayerId =
		typeof playerId === "string" && playerId.length > 0 ? playerId : null;
	const {
		periodMonth,
		setPeriodMonth,
		settings,
		fees,
		loading,
		actionLoading,
		loadError,
		loadPayments,
		saveSettings,
		ensureMonth,
		recordPayment,
	} = useAdminPayments(profile?.role === "admin");
	const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
	const [selectedFee, setSelectedFee] = useState<PlayerMonthlyFee | null>(null);

	const filteredFees = useMemo(
		() =>
			fees.filter(
				(fee) =>
					(!selectedPlayerId || fee.player_id === selectedPlayerId) &&
					(statusFilter === "all" ||
						getPaymentStatus(fee) === statusFilter),
			),
		[fees, selectedPlayerId, statusFilter],
	);
	const selectedPlayerName = useMemo(() => {
		const fee = fees.find((item) => item.player_id === selectedPlayerId);
		return fee?.player
			? `${fee.player.first_name} ${fee.player.last_name}`
			: null;
	}, [fees, selectedPlayerId]);
	const totals = useMemo(
		() => ({
			expected: fees.reduce((sum, fee) => sum + fee.expected_cents, 0),
			paid: fees.reduce((sum, fee) => sum + fee.paid_cents, 0),
			arrears: fees.filter((fee) => fee.paid_cents < fee.expected_cents).length,
		}),
		[fees],
	);

	React.useEffect(() => {
		if (profile && profile.role !== "admin") {
			router.replace("/profile");
		}
	}, [profile]);

	const handleSaveSettings = async (
		amount: string,
		dueDay: string,
		active: boolean,
	) => {
		try {
			await saveSettings(amount, dueDay, active);
			Alert.alert("Gotowe", "Ustawienia składki zostały zapisane.");
		} catch (error) {
			Alert.alert("Nie zapisano ustawień", getErrorMessage(error, "Spróbuj ponownie."));
		}
	};

	const handleEnsureMonth = async () => {
		try {
			const count = await ensureMonth();
			Alert.alert(
				"Miesiąc gotowy",
				count > 0
					? `Utworzono ${count} nowych należności.`
					: "Wszystkie powiązane dzieci mają już należność w tym miesiącu.",
			);
		} catch (error) {
			Alert.alert("Nie utworzono miesiąca", getErrorMessage(error, "Spróbuj ponownie."));
		}
	};

	const handleRecordPayment = async (
		fee: PlayerMonthlyFee,
		paidCents: number,
		paidAt: string | null,
		note: string,
	) => {
		try {
			await recordPayment(fee.id, paidCents, paidAt, note);
			setSelectedFee(null);
		} catch (error) {
			Alert.alert("Nie zapisano wpłaty", getErrorMessage(error, "Spróbuj ponownie."));
		}
	};

	return (
		<View style={styles.container}>
			<LinearGradient
				colors={[COLORS.primaryDark, COLORS.primary]}
				style={[styles.header, { paddingTop: insets.top + 8 }]}
			>
				<IconButton
					icon="arrow-left"
					iconColor={COLORS.white}
					onPress={() =>
						router.canGoBack() ? router.back() : router.replace("/profile")
					}
				/>
				<View style={styles.headerText}>
					<Title style={styles.headerTitle}>Płatności</Title>
					<Text style={styles.headerSubtitle}>
						Ustaw kwotę, utwórz miesiąc i potwierdzaj wpłaty
					</Text>
				</View>
			</LinearGradient>

			{loading ? (
				<View style={styles.loader}>
					<ActivityIndicator size="large" color={COLORS.primary} />
				</View>
			) : (
				<ScrollView
					contentContainerStyle={styles.content}
					showsVerticalScrollIndicator={false}
				>
					{loadError && (
						<Card style={styles.card}>
							<Card.Content style={styles.loadErrorCard}>
								<Text style={styles.loadErrorText}>{loadError}</Text>
								<Button
									mode="outlined"
									onPress={() => {
										void loadPayments().catch((error) =>
											Alert.alert(
												"Nie udało się odświeżyć",
												getErrorMessage(error, "Spróbuj ponownie."),
											),
										);
									}}
								>
									Odśwież
								</Button>
							</Card.Content>
						</Card>
					)}
					<PaymentSettingsCard
						settings={settings}
						loading={actionLoading}
						onSave={handleSaveSettings}
					/>

					<Card style={styles.card}>
						<Card.Content>
							<Text style={styles.sectionTitle}>Okres rozliczeniowy</Text>
							<View style={styles.monthRow}>
								<IconButton
									icon="chevron-left"
									mode="contained-tonal"
									onPress={() =>
										setPeriodMonth(shiftPeriodMonth(periodMonth, -1))
									}
								/>
								<Text style={styles.monthLabel}>
									{formatPeriodMonth(periodMonth)}
								</Text>
								<IconButton
									icon="chevron-right"
									mode="contained-tonal"
									onPress={() => setPeriodMonth(shiftPeriodMonth(periodMonth, 1))}
								/>
							</View>
							<Button
								mode="contained"
								icon="calendar-plus"
								onPress={() => void handleEnsureMonth()}
								loading={actionLoading}
								disabled={actionLoading || !settings?.active}
							>
								Utwórz miesiąc
							</Button>
							{!settings?.active && (
								<Text style={styles.warning}>
									Najpierw zapisz i aktywuj składkę miesięczną.
								</Text>
							)}
						</Card.Content>
					</Card>

					<View style={styles.summaryRow}>
						<View style={styles.summaryCard}>
							<Text style={styles.summaryValue}>{formatCurrency(totals.paid)}</Text>
							<Text style={styles.summaryLabel}>Przychody</Text>
						</View>
						<View style={styles.summaryCard}>
							<Text style={styles.summaryValue}>{formatCurrency(totals.expected)}</Text>
							<Text style={styles.summaryLabel}>Oczekiwane</Text>
						</View>
						<View style={styles.summaryCard}>
							<Text style={[styles.summaryValue, styles.arrears]}>{totals.arrears}</Text>
							<Text style={styles.summaryLabel}>Zaległości</Text>
						</View>
					</View>

					<SegmentedButtons
						value={statusFilter}
						onValueChange={(value) => setStatusFilter(value as StatusFilter)}
						buttons={[
							{ value: "all", label: "Wszystkie" },
							{ value: "unpaid", label: "Nieopłacone" },
							{ value: "partial", label: "Częściowe" },
							{ value: "paid", label: "Opłacone" },
						]}
						style={styles.filters}
					/>

					{selectedPlayerId && (
						<Card style={styles.playerFilterCard}>
							<Card.Content style={styles.playerFilter}>
								<View style={styles.playerFilterText}>
									<Text style={styles.playerFilterTitle}>Filtr zawodnika</Text>
									<Text style={styles.playerFilterName}>
										{selectedPlayerName ?? "Wybrany zawodnik"}
									</Text>
								</View>
								<Button
									compact
									mode="text"
									onPress={() => router.replace("/admin/manage_payments")}
								>
									Pokaż wszystkich
								</Button>
							</Card.Content>
						</Card>
					)}

					{filteredFees.length === 0 ? (
						<Card style={styles.card}>
							<Card.Content style={styles.empty}>
								<MaterialCommunityIcons
									name="wallet-outline"
									size={42}
									color={COLORS.textLight}
								/>
								<Text style={styles.emptyText}>
									{fees.length === 0
										? "Brak należności w tym miesiącu. Utwórz miesiąc po aktywowaniu składki."
										: "Brak należności dla wybranego filtra."}
								</Text>
							</Card.Content>
						</Card>
					) : (
						filteredFees.map((fee) => {
							const status = getPaymentStatus(fee);
							return (
								<Card key={fee.id} style={styles.feeCard}>
									<Card.Content>
										<View style={styles.feeHeader}>
											<View style={styles.feeIdentity}>
												<Text style={styles.playerName}>
													{fee.player
														? `${fee.player.first_name} ${fee.player.last_name}`
														: "Nieznany zawodnik"}
												</Text>
												<Text style={styles.teamName}>{getTeamName(fee)}</Text>
											</View>
											<Text style={[styles.status, { color: statusColors[status] }]}>
												{getPaymentStatusLabel(status)}
											</Text>
										</View>
										<View style={styles.paymentDetails}>
											<Text style={styles.amount}>
												{formatCurrency(fee.paid_cents)} /{" "}
												{formatCurrency(fee.expected_cents)}
											</Text>
											<Text style={styles.meta}>Termin: {formatDate(fee.due_date)}</Text>
											{fee.paid_at && (
												<Text style={styles.meta}>
													Wpłata: {formatDate(fee.paid_at)}
												</Text>
											)}
											{fee.note && <Text style={styles.note}>{fee.note}</Text>}
										</View>
									</Card.Content>
									<Card.Actions>
										<Button
											mode={status === "paid" ? "outlined" : "contained"}
											onPress={() => setSelectedFee(fee)}
										>
											{status === "unpaid" ? "Zapisz wpłatę" : "Edytuj wpłatę"}
										</Button>
									</Card.Actions>
								</Card>
							);
						})
					)}
				</ScrollView>
			)}

			{selectedFee && (
				<PaymentEditorDialog
					key={selectedFee.id}
					fee={selectedFee}
					loading={actionLoading}
					onDismiss={() => setSelectedFee(null)}
					onSave={handleRecordPayment}
				/>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: "#f8fafc" },
	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingBottom: 10,
		paddingHorizontal: 4,
	},
	headerText: { flex: 1 },
	headerTitle: {
		color: COLORS.white,
		fontFamily: FONTS.extraBold,
		fontSize: 21,
		lineHeight: 25,
	},
	headerSubtitle: {
		color: "rgba(255,255,255,0.78)",
		fontFamily: FONTS.regular,
		fontSize: 12,
	},
	loader: { flex: 1, alignItems: "center", justifyContent: "center" },
	content: { padding: 14, paddingBottom: 40 },
	card: {
		marginBottom: 14,
		borderRadius: 16,
		borderWidth: 1,
		borderColor: COLORS.border,
		backgroundColor: COLORS.white,
	},
	sectionTitle: {
		fontFamily: FONTS.extraBold,
		color: COLORS.textDark,
		fontSize: 16,
	},
	loadErrorCard: {
		alignItems: "center",
		gap: 10,
	},
	loadErrorText: {
		fontFamily: FONTS.regular,
		color: COLORS.error,
		textAlign: "center",
	},
	monthRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginVertical: 7,
	},
	monthLabel: {
		flex: 1,
		textAlign: "center",
		fontFamily: FONTS.bold,
		color: COLORS.textDark,
		fontSize: 17,
	},
	warning: {
		marginTop: 8,
		color: COLORS.error,
		fontFamily: FONTS.regular,
		fontSize: 12,
	},
	summaryRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
	summaryCard: {
		flex: 1,
		backgroundColor: COLORS.white,
		borderWidth: 1,
		borderColor: COLORS.border,
		borderRadius: 14,
		padding: 10,
	},
	summaryValue: {
		fontFamily: FONTS.extraBold,
		fontSize: 14,
		color: COLORS.primaryDark,
	},
	summaryLabel: {
		fontFamily: FONTS.regular,
		fontSize: 10,
		color: COLORS.textLight,
		marginTop: 3,
	},
	arrears: { color: COLORS.error },
	filters: { marginBottom: 12 },
	playerFilterCard: {
		marginBottom: 12,
		backgroundColor: "#eef6ff",
		borderColor: "#bfdbfe",
		borderWidth: 1,
		borderRadius: 14,
	},
	playerFilter: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	playerFilterText: { flex: 1 },
	playerFilterTitle: {
		color: COLORS.primaryDark,
		fontFamily: FONTS.bold,
		fontSize: 12,
	},
	playerFilterName: {
		color: COLORS.textDark,
		fontFamily: FONTS.medium,
		fontSize: 14,
	},
	empty: { alignItems: "center", paddingVertical: 22, gap: 8 },
	emptyText: {
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		textAlign: "center",
	},
	feeCard: {
		marginBottom: 10,
		borderRadius: 15,
		backgroundColor: COLORS.white,
		borderWidth: 1,
		borderColor: COLORS.border,
	},
	feeHeader: {
		flexDirection: "row",
		alignItems: "flex-start",
		justifyContent: "space-between",
		gap: 8,
	},
	feeIdentity: { flex: 1 },
	playerName: {
		fontFamily: FONTS.bold,
		fontSize: 16,
		color: COLORS.textDark,
	},
	teamName: {
		fontFamily: FONTS.regular,
		fontSize: 12,
		color: COLORS.textLight,
		marginTop: 2,
	},
	status: { fontFamily: FONTS.bold, fontSize: 12 },
	paymentDetails: { marginTop: 10 },
	amount: {
		fontFamily: FONTS.extraBold,
		color: COLORS.primaryDark,
		fontSize: 17,
	},
	meta: {
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		fontSize: 12,
		marginTop: 3,
	},
	note: {
		fontFamily: FONTS.regular,
		color: COLORS.textDark,
		fontSize: 12,
		marginTop: 7,
		fontStyle: "italic",
	},
});
