import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Dialog, Portal, RadioButton, Text } from "react-native-paper";

import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { AdminMember, AdminTeam } from "../../types/member";

type MemberTeamDialogProps = {
	member: AdminMember;
	teams: AdminTeam[];
	loading: boolean;
	onDismiss: () => void;
	onSave: (teamId: number | null) => Promise<void>;
};

export function MemberTeamDialog({
	member,
	teams,
	loading,
	onDismiss,
	onSave,
}: MemberTeamDialogProps) {
	const [teamId, setTeamId] = useState(
		member.team_id === null ? "none" : String(member.team_id),
	);

	return (
		<Portal>
			<Dialog visible onDismiss={loading ? undefined : onDismiss} style={styles.dialog}>
				<Dialog.Title style={styles.title}>Grupa zawodnika</Dialog.Title>
				<Dialog.Content>
					<Text style={styles.memberName}>
						{member.first_name} {member.last_name}
					</Text>
					<ScrollView style={styles.options}>
						<RadioButton.Group value={teamId} onValueChange={setTeamId}>
							<View style={styles.option}>
								<RadioButton value="none" color={COLORS.primary} />
								<Text style={styles.optionText}>Bez grupy</Text>
							</View>
							{teams.map((team) => (
								<View key={team.id} style={styles.option}>
									<RadioButton value={String(team.id)} color={COLORS.primary} />
									<Text style={styles.optionText}>{team.name}</Text>
								</View>
							))}
						</RadioButton.Group>
					</ScrollView>
				</Dialog.Content>
				<Dialog.Actions>
					<Button disabled={loading} onPress={onDismiss}>Anuluj</Button>
					<Button
						disabled={loading}
						loading={loading}
						onPress={() =>
							void onSave(teamId === "none" ? null : Number(teamId))
						}
					>
						Zapisz
					</Button>
				</Dialog.Actions>
			</Dialog>
		</Portal>
	);
}

const styles = StyleSheet.create({
	dialog: { backgroundColor: COLORS.white, borderRadius: 20 },
	title: { color: COLORS.primaryDark, fontFamily: FONTS.extraBold },
	memberName: {
		color: COLORS.textDark,
		fontFamily: FONTS.bold,
		marginBottom: 8,
	},
	options: { maxHeight: 350 },
	option: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 48,
	},
	optionText: {
		color: COLORS.textDark,
		fontFamily: FONTS.medium,
		marginLeft: 6,
	},
});
