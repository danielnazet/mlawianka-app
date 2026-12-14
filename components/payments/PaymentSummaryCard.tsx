import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Button, Card, Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";

import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { useParentPayments } from "../../hooks/useParentPayments";
import {
	formatCurrency,
	formatPeriodMonth,
	getCurrentPeriodMonth,
	getPaymentSummary,
} from "../../lib/payments";

export function PaymentSummaryCard() {
	const { periodMonth, payments, loading, error, refresh } =
		useParentPayments(true);
	const summary = getPaymentSummary(payments);
	const displayedPeriodMonth = periodMonth ?? getCurrentPeriodMonth();

	return (
		<Card style={styles.card}>
			<Card.Content>
				<View style={styles.header}>
					<View style={styles.iconWrap}>
						<MaterialCommunityIcons
							name="wallet-outline"
							size={24}
							color={COLORS.primary}
						/>
					</View>
					<View style={styles.headerText}>
						<Text style={styles.title}>
							Składki — {formatPeriodMonth(displayedPeriodMonth)}
						</Text>
						<Text style={styles.subtitle}>
							Płatności są potwierdzane ręcznie przez administratora.
						</Text>
					</View>
				</View>

				{loading && payments.length === 0 ? (
					<ActivityIndicator color={COLORS.primary} style={styles.loader} />
				) : null}
				{error && (
					<View style={styles.errorRow}>
						<Text style={styles.error}>{error}</Text>
						<Button
							compact
							mode="text"
							onPress={() => {
								void refresh();
							}}
							accessibilityLabel="Spróbuj ponownie pobrać składki"
						>
							Ponów
						</Button>
					</View>
				)}
				{payments.length === 0 && !loading && !error ? (
					<View style={styles.summaryContent}>
						<Text style={styles.empty}>
							Administrator nie utworzył jeszcze należności za bieżący
							miesiąc.
						</Text>
					</View>
				) : payments.length > 0 ? (
					<View style={styles.summaryContent}>
						<View style={styles.summaryRow}>
							<View style={styles.metric}>
								<Text style={styles.metricValue}>
									{summary.paidCount}/{summary.childrenCount}
								</Text>
								<Text style={styles.metricLabel}>opłacone</Text>
							</View>
							<View style={styles.metric}>
								<Text style={styles.metricValue}>{summary.dueCount}</Text>
								<Text style={styles.metricLabel}>do zapłaty</Text>
							</View>
							<View style={styles.metricAmount}>
								<Text style={styles.amount}>
									{formatCurrency(summary.outstandingCents)}
								</Text>
								<Text style={styles.metricLabel}>łącznie pozostało</Text>
							</View>
						</View>
					</View>
				) : null}
				<Button
					mode="outlined"
					icon="chevron-right"
					contentStyle={styles.detailsButtonContent}
					labelStyle={styles.detailsButtonLabel}
					onPress={() => router.push("/profile/payments")}
					accessibilityLabel="Zobacz szczegóły składek"
				>
					Zobacz składki
				</Button>
			</Card.Content>
		</Card>
	);
}

const styles = StyleSheet.create({
	card: {
		marginBottom: 14,
		borderRadius: 18,
		backgroundColor: COLORS.white,
		borderWidth: 1,
		borderColor: COLORS.border,
		elevation: 1,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		marginBottom: 8,
	},
	iconWrap: {
		width: 42,
		height: 42,
		borderRadius: 12,
		backgroundColor: COLORS.primaryLight,
		alignItems: "center",
		justifyContent: "center",
	},
	headerText: {
		flex: 1,
		marginLeft: 12,
	},
	title: {
		fontFamily: FONTS.extraBold,
		color: COLORS.textDark,
		fontSize: 16,
	},
	subtitle: {
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		fontSize: 11,
		lineHeight: 16,
		marginTop: 2,
	},
	loader: {
		paddingVertical: 18,
	},
	summaryContent: {
		paddingVertical: 6,
	},
	summaryRow: {
		flexDirection: "row",
		alignItems: "stretch",
	},
	metric: {
		flex: 1,
		justifyContent: "center",
		borderRightWidth: 1,
		borderRightColor: COLORS.border,
		paddingRight: 10,
	},
	metricAmount: {
		flex: 1.25,
		justifyContent: "center",
		paddingLeft: 12,
	},
	metricValue: {
		fontFamily: FONTS.extraBold,
		color: COLORS.textDark,
		fontSize: 20,
	},
	metricLabel: {
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		fontSize: 11,
		lineHeight: 15,
	},
	empty: {
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		paddingVertical: 8,
		lineHeight: 19,
	},
	error: {
		flex: 1,
		fontFamily: FONTS.regular,
		color: COLORS.error,
		paddingVertical: 8,
	},
	errorRow: {
		flexDirection: "row",
		alignItems: "center",
		paddingVertical: 4,
	},
	amount: {
		fontFamily: FONTS.extraBold,
		color: COLORS.primaryDark,
		fontSize: 18,
	},
	detailsButtonContent: {
		minHeight: 46,
		flexDirection: "row-reverse",
	},
	detailsButtonLabel: {
		fontFamily: FONTS.bold,
	},
});
