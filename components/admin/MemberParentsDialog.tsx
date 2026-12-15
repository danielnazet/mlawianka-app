import React, { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { Button, Dialog, Divider, Portal, Text, TextInput } from "react-native-paper";

import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { AdminMember, AdminParent } from "../../types/member";

type MemberParentsDialogProps = {
	member: AdminMember;
	parents: AdminParent[];
	loading: boolean;
	onDismiss: () => void;
	onAdd: (parentId: string) => Promise<void>;
	onRemove: (parentId: string) => Promise<void>;
};

function matchesParent(parent: AdminParent, search: string): boolean {
	const query = search.trim().toLocaleLowerCase("pl");
	return !query || [parent.first_name, parent.last_name, parent.email ?? ""].some(
		(value) => value.toLocaleLowerCase("pl").includes(query),
	);
}

export function MemberParentsDialog({
	member,
	parents,
	loading,
	onDismiss,
	onAdd,
	onRemove,
}: MemberParentsDialogProps) {
	const [search, setSearch] = useState("");
	const linkedIds = useMemo(
		() => new Set(member.parents.map((parent) => parent.id)),
		[member.parents],
	);
	const availableParents = useMemo(
		() =>
			parents.filter(
				(parent) => !linkedIds.has(parent.id) && matchesParent(parent, search),
			),
		[linkedIds, parents, search],
	);

	const confirmRemoval = (parent: AdminParent) => {
		Alert.alert(
			"Usuń powiązanie rodzica",
			`Czy na pewno usunąć powiązanie ${parent.first_name} ${parent.last_name} z zawodnikiem ${member.first_name} ${member.last_name}?`,
			[
				{ text: "Anuluj", style: "cancel" },
				{
					text: "Usuń powiązanie",
					style: "destructive",
					onPress: () => void onRemove(parent.id),
				},
			],
		);
	};

	return (
		<Portal>
			<Dialog visible onDismiss={loading ? undefined : onDismiss} style={styles.dialog}>
				<Dialog.Title style={styles.title}>Relacje rodzicielskie</Dialog.Title>
				<Dialog.Content>
					<Text style={styles.memberName}>
						{member.first_name} {member.last_name}
					</Text>
					<ScrollView style={styles.scroll}>
						<Text style={styles.sectionTitle}>Powiązani rodzice</Text>
						{member.parents.length === 0 ? (
							<Text style={styles.empty}>Brak powiązanego rodzica</Text>
						) : (
							member.parents.map((parent) => (
								<View key={parent.id} style={styles.personRow}>
									<View style={styles.personInfo}>
										<Text style={styles.personName}>
											{parent.first_name} {parent.last_name}
										</Text>
										<Text style={styles.personEmail}>
											{parent.email ?? "Brak adresu e-mail"}
										</Text>
									</View>
									<Button
										compact
										textColor={COLORS.error}
										disabled={loading}
										onPress={() => confirmRemoval(parent)}
									>
										Usuń
									</Button>
								</View>
							))
						)}

						<Divider style={styles.divider} />
						<Text style={styles.sectionTitle}>Dodaj istniejącego rodzica</Text>
						<TextInput
							mode="outlined"
							placeholder="Imię, nazwisko lub e-mail"
							value={search}
							onChangeText={setSearch}
							left={<TextInput.Icon icon="magnify" />}
							style={styles.search}
						/>
						{availableParents.length === 0 ? (
							<Text style={styles.empty}>Brak pasujących rodziców.</Text>
						) : (
							availableParents.map((parent) => (
								<View key={parent.id} style={styles.personRow}>
									<View style={styles.personInfo}>
										<Text style={styles.personName}>
											{parent.first_name} {parent.last_name}
										</Text>
										<Text style={styles.personEmail}>
											{parent.email ?? "Brak adresu e-mail"}
										</Text>
									</View>
									<Button
										compact
										mode="contained"
										disabled={loading}
										onPress={() => void onAdd(parent.id)}
									>
										Dodaj
									</Button>
								</View>
							))
						)}
					</ScrollView>
				</Dialog.Content>
				<Dialog.Actions>
					<Button disabled={loading} onPress={onDismiss}>Zamknij</Button>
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
		marginBottom: 12,
	},
	scroll: { maxHeight: 480 },
	sectionTitle: {
		color: COLORS.textDark,
		fontFamily: FONTS.bold,
		fontSize: 14,
	},
	personRow: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 56,
		paddingVertical: 4,
		gap: 8,
	},
	personInfo: { flex: 1 },
	personName: {
		color: COLORS.textDark,
		fontFamily: FONTS.medium,
		fontSize: 14,
	},
	personEmail: {
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 12,
	},
	divider: { marginVertical: 12 },
	search: { backgroundColor: COLORS.white, marginTop: 9 },
	empty: {
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		fontSize: 13,
		paddingVertical: 10,
	},
});
