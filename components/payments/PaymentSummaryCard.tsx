import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Card, Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { useParentPayments } from "../../hooks/useParentPayments";
import {
	formatCurrency,
	formatDate,
	formatPeriodMonth,
	getPaymentStatus,
	getPaymentStatusLabel,
} from "../../lib/payments";

const statusColors = {
	unpaid: COLORS.error,
	partial: "#d97706",
	paid: COLORS.success,
};

export function PaymentSummaryCard() {
	const { periodMonth, payments, loading, error } = useParentPayments(true);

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
						<Text style={styles.title}>Składki — {formatPeriodMonth(periodMonth)}</Text>
						<Text style={styles.subtitle}>
							Płatności są potwierdzane ręcznie przez administratora.
						</Text>
					</View>
				</View>

				{loading ? (
					<ActivityIndicator color={COLORS.primary} style={styles.loader} />
				) : error ? (
					<Text style={styles.error}>{error}</Text>
				) : payments.length === 0 ? (
					<Text style={styles.empty}>
						Administrator nie utworzył jeszcze należności za bieżący miesiąc.
					</Text>
				) : (
					payments.map((fee, index) => {
						const status = getPaymentStatus(fee);
						return (
							<View
								key={fee.id}
								style={[styles.row, index > 0 && styles.rowBorder]}
							>
								<View style={styles.rowTop}>
									<Text style={styles.playerName}>
										{fee.player
											? `${fee.player.first_name} ${fee.player.last_name}`
											: "Nieznany zawodnik"}
									</Text>
									<Text style={[styles.badge, { color: statusColors[status] }]}>
										{getPaymentStatusLabel(status)}
									</Text>
								</View>
								<Text style={styles.amount}>
									{formatCurrency(fee.paid_cents)} / {formatCurrency(fee.expected_cents)}
								</Text>
								<Text style={styles.detail}>Termin: {formatDate(fee.due_date)}</Text>
								{fee.paid_at && (
									<Text style={styles.detail}>Wpłata: {formatDate(fee.paid_at)}</Text>
								)}
							</View>
						);
					})
				)}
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
	empty: {
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		paddingVertical: 8,
		lineHeight: 19,
	},
	error: {
		fontFamily: FONTS.regular,
		color: COLORS.error,
		paddingVertical: 8,
	},
	row: {
		paddingVertical: 11,
	},
	rowBorder: {
		borderTopWidth: 1,
		borderTopColor: COLORS.border,
	},
	rowTop: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
	},
	playerName: {
		flex: 1,
		fontFamily: FONTS.bold,
		color: COLORS.textDark,
		fontSize: 14,
	},
	badge: {
		fontFamily: FONTS.bold,
		fontSize: 12,
	},
	amount: {
		fontFamily: FONTS.bold,
		color: COLORS.primaryDark,
		fontSize: 16,
		marginTop: 5,
	},
	detail: {
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		fontSize: 12,
		marginTop: 2,
	},
});
