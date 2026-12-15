import React from "react";
import { StyleSheet, View } from "react-native";
import { Avatar, Button, Card, Text } from "react-native-paper";

import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { getMemberAge, getMemberInitials } from "../../lib/members";
import { AdminMember } from "../../types/member";

type MemberCardProps = {
	member: AdminMember;
	onChangeTeam: (member: AdminMember) => void;
	onPayments: (member: AdminMember) => void;
	onEditParents: (member: AdminMember) => void;
};

export function MemberCard({
	member,
	onChangeTeam,
	onPayments,
	onEditParents,
}: MemberCardProps) {
	const age = getMemberAge(member);

	return (
		<Card style={styles.card}>
			<Card.Content>
				<View style={styles.header}>
					<Avatar.Text
						size={46}
						label={getMemberInitials(member)}
						style={styles.avatar}
						labelStyle={styles.avatarLabel}
					/>
					<View style={styles.identity}>
						<Text style={styles.name}>
							{member.first_name} {member.last_name}
						</Text>
						<Text style={styles.meta}>
							{member.team?.name ?? "Bez grupy"}
						</Text>
					</View>
				</View>

				<View style={styles.details}>
					<Text style={styles.detail}>
						Rok urodzenia:{" "}
						<Text style={styles.value}>
							{member.birth_year ?? "Nie podano"}
						</Text>
					</Text>
					<Text style={styles.detail}>
						Wiek: <Text style={styles.value}>{age !== null ? `${age} lat` : "Nie podano"}</Text>
					</Text>
				</View>

				<View style={styles.parents}>
					<Text style={styles.sectionLabel}>
						{member.parents.length > 1 ? "Rodzice" : "Rodzic"}
					</Text>
					{member.parents.length === 0 ? (
						<View style={styles.missingParent}>
							<Text style={styles.missingParentText}>
								Brak powiązanego rodzica
							</Text>
						</View>
					) : (
						member.parents.map((parent) => (
							<View key={parent.id} style={styles.parentRow}>
								<Text style={styles.parentName}>
									{parent.first_name} {parent.last_name}
								</Text>
								<Text style={styles.parentEmail}>
									{parent.email ?? "Brak adresu e-mail"}
								</Text>
							</View>
						))
					)}
				</View>

				<View style={styles.actions}>
					<Button
						mode="outlined"
						icon="account-group-outline"
						onPress={() => onChangeTeam(member)}
						style={styles.action}
						labelStyle={styles.actionLabel}
					>
						Grupa
					</Button>
					<Button
						mode="outlined"
						icon="wallet-outline"
						onPress={() => onPayments(member)}
						style={styles.action}
						labelStyle={styles.actionLabel}
					>
						Płatności
					</Button>
					<Button
						mode="contained"
						icon="account-child-outline"
						onPress={() => onEditParents(member)}
						style={styles.action}
						labelStyle={styles.actionLabel}
					>
						Relacje
					</Button>
				</View>
			</Card.Content>
		</Card>
	);
}

const styles = StyleSheet.create({
	card: {
		marginBottom: 12,
		borderRadius: 16,
		backgroundColor: COLORS.white,
		borderWidth: 1,
		borderColor: COLORS.border,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
	},
	avatar: { backgroundColor: COLORS.primary },
	avatarLabel: { color: COLORS.white, fontFamily: FONTS.bold },
	identity: { flex: 1, marginLeft: 12 },
	name: {
		color: COLORS.textDark,
		fontFamily: FONTS.bold,
		fontSize: 17,
	},
	meta: {
		color: COLORS.primary,
		fontFamily: FONTS.medium,
		fontSize: 13,
		marginTop: 2,
	},
	details: {
		flexDirection: "row",
		gap: 18,
		paddingVertical: 11,
		marginTop: 10,
		borderTopWidth: 1,
		borderBottomWidth: 1,
		borderColor: "#eef2f7",
	},
	detail: {
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 13,
	},
	value: { color: COLORS.textDark, fontFamily: FONTS.bold },
	parents: { paddingTop: 11 },
	sectionLabel: {
		color: COLORS.textDark,
		fontFamily: FONTS.bold,
		fontSize: 13,
		marginBottom: 5,
	},
	parentRow: { marginTop: 3 },
	parentName: {
		color: COLORS.textDark,
		fontFamily: FONTS.medium,
		fontSize: 14,
	},
	parentEmail: {
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 12,
	},
	missingParent: {
		borderRadius: 9,
		backgroundColor: "#fff7ed",
		paddingHorizontal: 10,
		paddingVertical: 8,
	},
	missingParentText: {
		color: "#9a3412",
		fontFamily: FONTS.medium,
		fontSize: 13,
	},
	actions: {
		flexDirection: "row",
		gap: 7,
		marginTop: 14,
	},
	action: {
		flex: 1,
		minHeight: 44,
		justifyContent: "center",
		borderRadius: 10,
	},
	actionLabel: {
		fontFamily: FONTS.bold,
		fontSize: 11,
	},
});
