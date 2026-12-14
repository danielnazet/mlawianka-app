import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Dialog, Portal, Text, TextInput } from "react-native-paper";

import { formatCurrency, parseAmountToCents } from "../../lib/payments";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { PlayerMonthlyFee } from "../../types/payment";

type PaymentEditorDialogProps = {
	fee: PlayerMonthlyFee;
	loading: boolean;
	onDismiss: () => void;
	onSave: (
		fee: PlayerMonthlyFee,
		paidCents: number,
		paidAt: string | null,
		note: string,
	) => Promise<void>;
};

function currentDate(): string {
	const now = new Date();
	const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
	return local.toISOString().slice(0, 10);
}

export function PaymentEditorDialog({
	fee,
	loading,
	onDismiss,
	onSave,
}: PaymentEditorDialogProps) {
	const [amount, setAmount] = useState(
		(fee.paid_cents / 100).toFixed(2).replace(".", ","),
	);
	const [paidAt, setPaidAt] = useState(fee.paid_at?.slice(0, 10) ?? currentDate());
	const [note, setNote] = useState(fee.note ?? "");
	const [validationError, setValidationError] = useState<string | null>(null);

	const handleSave = async () => {
		const paidCents = parseAmountToCents(amount);
		if (paidCents === null || paidCents < 0 || paidCents > fee.expected_cents) {
			setValidationError(
				`Kwota musi mieścić się od 0 do ${formatCurrency(fee.expected_cents)}.`,
			);
			return;
		}
		if (paidCents > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(paidAt)) {
			setValidationError("Podaj datę wpłaty w formacie RRRR-MM-DD.");
			return;
		}

		await onSave(fee, paidCents, paidCents === 0 ? null : paidAt, note);
	};

	const playerName = fee.player
		? `${fee.player.first_name} ${fee.player.last_name}`
		: "Zawodnik";

	return (
		<Portal>
			<Dialog visible onDismiss={onDismiss} style={styles.dialog}>
				<Dialog.Title style={styles.title}>Wpłata — {playerName}</Dialog.Title>
				<Dialog.Content>
					<Text style={styles.expected}>
						Należność: {formatCurrency(fee.expected_cents)}
					</Text>
					<View style={styles.quickActions}>
						<Button
							mode="outlined"
							compact
							onPress={() => setAmount("0")}
							disabled={loading}
						>
							Cofnij
						</Button>
						<Button
							mode="contained"
							compact
							onPress={() =>
								setAmount((fee.expected_cents / 100).toFixed(2).replace(".", ","))
							}
							disabled={loading}
						>
							Zapłacono w całości
						</Button>
					</View>
					<TextInput
						mode="outlined"
						label="Wpłacona kwota (PLN)"
						value={amount}
						onChangeText={setAmount}
						keyboardType="decimal-pad"
						style={styles.input}
					/>
					<TextInput
						mode="outlined"
						label="Data wpłaty (RRRR-MM-DD)"
						value={paidAt}
						onChangeText={setPaidAt}
						style={styles.input}
					/>
					<TextInput
						mode="outlined"
						label="Uwaga (opcjonalnie)"
						value={note}
						onChangeText={setNote}
						multiline
						style={styles.input}
					/>
					{validationError && <Text style={styles.error}>{validationError}</Text>}
				</Dialog.Content>
				<Dialog.Actions>
					<Button onPress={onDismiss} disabled={loading}>
						Anuluj
					</Button>
					<Button onPress={() => void handleSave()} loading={loading} disabled={loading}>
						Zapisz
					</Button>
				</Dialog.Actions>
			</Dialog>
		</Portal>
	);
}

const styles = StyleSheet.create({
	dialog: {
		backgroundColor: COLORS.white,
	},
	title: {
		fontFamily: FONTS.bold,
	},
	expected: {
		fontFamily: FONTS.bold,
		color: COLORS.textDark,
		marginBottom: 10,
	},
	quickActions: {
		flexDirection: "row",
		justifyContent: "space-between",
		gap: 8,
		marginBottom: 12,
	},
	input: {
		marginBottom: 10,
		backgroundColor: COLORS.white,
	},
	error: {
		fontFamily: FONTS.regular,
		color: COLORS.error,
		fontSize: 12,
	},
});
