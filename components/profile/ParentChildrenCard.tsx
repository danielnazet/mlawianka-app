import React from "react";
import { View } from "react-native";
import { Button, Card, Text } from "react-native-paper";

import { COLORS } from "../../css/colors";
import { Profile, ProfileChild } from "../../types/profile";
import { ProfileInfoRow } from "./ProfileInfoRow";
import { profileStyles } from "./ProfileStyles";

type ParentChildrenCardProps = {
	profile: Profile | null;
	childProfiles: ProfileChild[];
	onAddChild: () => void;
};

export function ParentChildrenCard({
	profile,
	childProfiles,
	onAddChild,
}: ParentChildrenCardProps) {
	const childName = [profile?.child_first_name, profile?.child_last_name]
		.filter(Boolean)
		.join(" ");

	return (
		<Card style={profileStyles.card}>
			<Card.Content style={profileStyles.cardContent}>
				<View style={profileStyles.parentHeader}>
					<Text
						style={[profileStyles.sectionTitle, profileStyles.parentTitle]}
					>
						Moje Dzieci w Klubie
					</Text>
					<Button
						mode="text"
						compact
						icon="plus"
						onPress={onAddChild}
						textColor={COLORS.primary}
						labelStyle={profileStyles.parentButtonLabel}
					>
						Dodaj dziecko
					</Button>
				</View>
				{childProfiles.length > 0 ? (
					childProfiles.map((child, index) => (
						<ProfileInfoRow
							key={child.id}
							icon="account-child-outline"
							label={`${child.first_name} ${child.last_name}`}
							value={
								child.teams && !Array.isArray(child.teams)
									? `Sugerowana grupa: ${child.teams.name}`
									: "Grupę zweryfikuje administrator"
							}
							last={index === childProfiles.length - 1}
						/>
					))
				) : (
					<ProfileInfoRow
						icon="account-child-outline"
						label="Dziecko"
						value={childName || "Nie podano danych dziecka"}
						last
					/>
				)}
			</Card.Content>
		</Card>
	);
}
