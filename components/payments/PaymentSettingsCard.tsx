import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Card, Switch, Text, TextInput } from "react-native-paper";

import { formatCurrency } from "../../lib/payments";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { MembershipFeeSettings } from "../../types/payment";

type PaymentSettingsCardProps = {
	settings: MembershipFeeSettings | null;
	loading: boolean;
	onSave: (amount: string, dueDay: string, active: boolean) => Promise<void>;
};

export function PaymentSettingsCard({
	settings,
	loading,
	onSave,
}: PaymentSettingsCardProps) {
	const [amount, setAmount] = useState(
		settings ? (settings.amount_cents / 100).toFixed(2).replace(".", ",") : "",
	);
	const [dueDay, setDueDay] = useState(settings ? String(settings.due_day) : "10");
	const [active, setActive] = useState(settings?.active ?? true);

	return (
		<Card style={styles.card}>
			<Card.Content>
				<Text style={styles.title}>Składka miesięczna</Text>
				<Text style={styles.subtitle}>
					Kwota jest kopiowana do nowych należności. Zmiana nie edytuje już utworzonych miesięcy.
				</Text>
				<View style={styles.fields}>
					<TextInput
						mode="outlined"
						label="Kwota (PLN)"
						value={amount}
						onChangeText={setAmount}
						keyboardType="decimal-pad"
						style={styles.amountInput}
					/>
					<TextInput
						mode="outlined"
						label="Dzień płatności"
						value={dueDay}
						onChangeText={setDueDay}
						keyboardType="number-pad"
						maxLength={2}
						style={styles.dayInput}
					/>
				</View>
				<View style={styles.switchRow}>
					<View>
						<Text style={styles.switchLabel}>Tworzenie składek aktywne</Text>
						<Text style={styles.hint}>
							{settings
								? `Obecnie: ${formatCurrency(settings.amount_cents)}`
								: "Ustaw kwotę przed utworzeniem miesiąca"}
						</Text>
					</View>
					<Switch value={active} onValueChange={setActive} color={COLORS.primary} />
				</View>
				<Button
					mode="contained"
					icon="content-save-outline"
					onPress={() => void onSave(amount, dueDay, active)}
					loading={loading}
					disabled={loading}
				>
					Zapisz ustawienia
				</Button>
			</Card.Content>
		</Card>
	);
}

const styles = StyleSheet.create({
	card: {
		marginBottom: 14,
		borderRadius: 16,
		backgroundColor: COLORS.white,
		borderWidth: 1,
		borderColor: COLORS.border,
	},
	title: {
		fontFamily: FONTS.extraBold,
		fontSize: 17,
		color: COLORS.textDark,
	},
	subtitle: {
		fontFamily: FONTS.regular,
		fontSize: 12,
		lineHeight: 17,
		color: COLORS.textLight,
		marginTop: 3,
		marginBottom: 12,
	},
	fields: {
		flexDirection: "row",
		gap: 10,
	},
	amountInput: {
		flex: 1,
		backgroundColor: COLORS.white,
	},
	dayInput: {
		width: 145,
		backgroundColor: COLORS.white,
	},
	switchRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 13,
	},
	switchLabel: {
		fontFamily: FONTS.bold,
		color: COLORS.textDark,
	},
	hint: {
		fontFamily: FONTS.regular,
		fontSize: 11,
		color: COLORS.textLight,
		marginTop: 2,
	},
});
