import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Chip, Text, TextInput } from "react-native-paper";

import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { AdminTeam, MemberGroupFilter } from "../../types/member";

type MemberFiltersProps = {
	search: string;
	group: MemberGroupFilter;
	teams: AdminTeam[];
	visibleCount: number;
	totalCount: number;
	onSearchChange: (value: string) => void;
	onGroupChange: (value: MemberGroupFilter) => void;
};

export function MemberFilters({
	search,
	group,
	teams,
	visibleCount,
	totalCount,
	onSearchChange,
	onGroupChange,
}: MemberFiltersProps) {
	return (
		<View style={styles.container}>
			<TextInput
				accessibilityLabel="Wyszukaj zawodnika lub rodzica"
				mode="outlined"
				placeholder="Zawodnik, rodzic lub e-mail"
				value={search}
				onChangeText={onSearchChange}
				left={<TextInput.Icon icon="magnify" />}
				right={
					search ? (
						<TextInput.Icon
							accessibilityLabel="Wyczyść wyszukiwanie"
							icon="close"
							onPress={() => onSearchChange("")}
						/>
					) : undefined
				}
				style={styles.search}
			/>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={styles.chips}
			>
				<Chip
					selected={group === "all"}
					onPress={() => onGroupChange("all")}
					style={styles.chip}
				>
					Wszystkie
				</Chip>
				<Chip
					selected={group === "unassigned"}
					onPress={() => onGroupChange("unassigned")}
					style={styles.chip}
				>
					Bez grupy
				</Chip>
				{teams.map((team) => (
					<Chip
						key={team.id}
						selected={group === team.id}
						onPress={() => onGroupChange(team.id)}
						style={styles.chip}
					>
						{team.name}
					</Chip>
				))}
			</ScrollView>
			<Text style={styles.count}>Pokazano {visibleCount} z {totalCount}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		paddingHorizontal: 14,
		paddingTop: 12,
		backgroundColor: COLORS.background,
	},
	search: {
		backgroundColor: COLORS.white,
	},
	chips: {
		gap: 8,
		paddingVertical: 10,
	},
	chip: {
		minHeight: 42,
	},
	count: {
		paddingBottom: 4,
		fontFamily: FONTS.medium,
		fontSize: 12,
		color: COLORS.textLight,
	},
});
