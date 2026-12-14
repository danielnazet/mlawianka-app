import React, { useEffect, useMemo } from "react";
import {
	ActivityIndicator,
	RefreshControl,
	ScrollView,
	StyleSheet,
	View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Button, Card, IconButton, Text, Title } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../../contexts/AuthContext";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { useParentPayments } from "../../hooks/useParentPayments";
import {
	formatCurrency,
	formatDate,
	formatPeriodMonth,
	getPaymentStatus,
	getPaymentStatusLabel,
	groupPaymentsByPeriod,
} from "../../lib/payments";
import { PaymentStatus } from "../../types/payment";

const statusColors: Record<PaymentStatus, string> = {
	unpaid: COLORS.error,
	partial: "#b45309",
	paid: "#15803d",
};

export default function ParentPaymentsScreen() {
	const { user, profile } = useAuth();
	const insets = useSafeAreaInsets();
	const isParent = profile?.role === "parent";
	const { payments, loading, error, refresh } = useParentPayments(
		isParent,
		null,
	);
	const periods = useMemo(() => groupPaymentsByPeriod(payments), [payments]);

	useEffect(() => {
		if (!user) {
			router.replace("/auth/login");
		} else if (profile && !isParent) {
			router.replace("/profile");
		}
	}, [isParent, profile, user]);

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
					<Title style={styles.headerTitle}>Składki dzieci</Title>
					<Text style={styles.headerSubtitle}>
						Historia należności dostępna tylko do odczytu
					</Text>
				</View>
			</LinearGradient>

			{loading && payments.length === 0 ? (
				<View
					accessible
					accessibilityLabel="Wczytywanie składek"
					style={styles.loading}
				>
					<ActivityIndicator size="large" color={COLORS.primary} />
					<Text style={styles.loadingText}>Wczytywanie składek…</Text>
				</View>
			) : (
				<ScrollView
					showsVerticalScrollIndicator={false}
					contentContainerStyle={styles.content}
					refreshControl={
						<RefreshControl
							refreshing={loading}
							onRefresh={refresh}
							colors={[COLORS.primary]}
							tintColor={COLORS.primary}
						/>
					}
				>
					{error && (
						<Card style={styles.errorCard}>
							<Card.Content style={styles.errorContent}>
								<Text style={styles.errorText}>{error}</Text>
								<Button
									compact
									mode="outlined"
									onPress={() => {
										void refresh();
									}}
									accessibilityLabel="Spróbuj ponownie pobrać historię składek"
								>
									Ponów
								</Button>
							</Card.Content>
						</Card>
					)}

					{periods.length === 0 ? (
						!error && (
						<Card style={styles.card}>
							<Card.Content style={styles.empty}>
								<MaterialCommunityIcons
									name="wallet-outline"
									size={34}
									color={COLORS.primary}
								/>
								<Text style={styles.emptyTitle}>Brak historii składek</Text>
								<Text style={styles.emptyText}>
									Należności pojawią się po utworzeniu miesiąca przez
									administratora.
								</Text>
							</Card.Content>
						</Card>
						)
					) : (
						periods.map((period) => (
							<Card key={period.periodMonth} style={styles.card}>
								<Card.Content>
									<Text style={styles.periodTitle}>
										{formatPeriodMonth(period.periodMonth)}
									</Text>
									{period.payments.map((payment, index) => {
										const status = getPaymentStatus(payment);
										return (
											<View
												key={payment.id}
												style={[
													styles.paymentRow,
													index > 0 && styles.paymentRowBorder,
												]}
											>
												<View style={styles.paymentTop}>
													<View style={styles.paymentIdentity}>
														<Text style={styles.playerName}>
															{payment.player
																? `${payment.player.first_name} ${payment.player.last_name}`
																: "Dziecko"}
														</Text>
														<Text style={styles.teamName}>
															{payment.player?.team?.name ?? "Bez przypisanej grupy"}
														</Text>
													</View>
													<Text
														style={[
															styles.status,
															{ color: statusColors[status] },
														]}
													>
														{getPaymentStatusLabel(status)}
													</Text>
												</View>
												<View style={styles.paymentBottom}>
													<Text style={styles.amount}>
														{formatCurrency(payment.paid_cents)} /{" "}
														{formatCurrency(payment.expected_cents)}
													</Text>
													<Text style={styles.dueDate}>
														Termin: {formatDate(payment.due_date)}
													</Text>
												</View>
												{payment.paid_at && (
													<Text style={styles.confirmedAt}>
														Potwierdzono: {formatDate(payment.paid_at)}
													</Text>
												)}
											</View>
										);
									})}
								</Card.Content>
							</Card>
						))
					)}

					<Text style={styles.readOnlyNote}>
						Wpłaty potwierdza administrator. Ten widok służy wyłącznie do
						sprawdzania historii.
					</Text>
				</ScrollView>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: COLORS.background },
	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 8,
		paddingBottom: 14,
	},
	headerText: { flex: 1, paddingRight: 16 },
	headerTitle: {
		color: COLORS.white,
		fontFamily: FONTS.extraBold,
		fontSize: 20,
		marginBottom: 0,
	},
	headerSubtitle: {
		color: "rgba(255,255,255,0.78)",
		fontFamily: FONTS.regular,
		fontSize: 12,
	},
	loading: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
	},
	loadingText: {
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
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
	errorCard: {
		marginBottom: 14,
		borderRadius: 14,
		backgroundColor: "#fef2f2",
	},
	errorContent: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	errorText: {
		flex: 1,
		color: "#b91c1c",
		fontFamily: FONTS.medium,
		fontSize: 12,
	},
	empty: {
		alignItems: "center",
		paddingVertical: 24,
	},
	emptyTitle: {
		marginTop: 10,
		color: COLORS.textDark,
		fontFamily: FONTS.bold,
		fontSize: 16,
	},
	emptyText: {
		maxWidth: 280,
		marginTop: 4,
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 13,
		lineHeight: 18,
		textAlign: "center",
	},
	periodTitle: {
		marginBottom: 4,
		color: COLORS.textDark,
		fontFamily: FONTS.extraBold,
		fontSize: 17,
		textTransform: "capitalize",
	},
	paymentRow: { paddingVertical: 13 },
	paymentRowBorder: {
		borderTopWidth: 1,
		borderTopColor: COLORS.border,
	},
	paymentTop: {
		flexDirection: "row",
		alignItems: "flex-start",
		justifyContent: "space-between",
		gap: 10,
	},
	paymentIdentity: { flex: 1 },
	playerName: {
		color: COLORS.textDark,
		fontFamily: FONTS.bold,
		fontSize: 15,
	},
	teamName: {
		marginTop: 2,
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 12,
	},
	status: {
		fontFamily: FONTS.bold,
		fontSize: 12,
	},
	paymentBottom: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
		marginTop: 9,
	},
	amount: {
		color: COLORS.primaryDark,
		fontFamily: FONTS.extraBold,
		fontSize: 16,
	},
	dueDate: {
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 12,
	},
	confirmedAt: {
		marginTop: 3,
		color: COLORS.success,
		fontFamily: FONTS.medium,
		fontSize: 11,
	},
	readOnlyNote: {
		paddingHorizontal: 12,
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 12,
		lineHeight: 18,
		textAlign: "center",
	},
});
