import React from "react";
import { Card, Text } from "react-native-paper";

import { Profile } from "../../types/profile";
import { ProfileInfoRow } from "./ProfileInfoRow";
import { profileStyles } from "./ProfileStyles";

type ProfileRoleCardsProps = {
	profile: Profile | null;
	teamName: string;
	coachTeam: string | null;
};

export function ProfileRoleCards({
	profile,
	teamName,
	coachTeam,
}: ProfileRoleCardsProps) {
	if (profile?.role === "player") {
		return (
			<Card style={profileStyles.card}>
				<Card.Content style={profileStyles.cardContent}>
					<Text style={profileStyles.sectionTitle}>Moja drużyna</Text>
					<ProfileInfoRow
						icon="account-group-outline"
						label="Grupa treningowa"
						value={teamName}
						last
					/>
				</Card.Content>
			</Card>
		);
	}

	if (profile?.role === "coach") {
		return (
			<Card style={profileStyles.card}>
				<Card.Content style={profileStyles.cardContent}>
					<Text style={profileStyles.sectionTitle}>Prowadzone zespoły</Text>
					<ProfileInfoRow
						icon="whistle-outline"
						label="Przypisane drużyny"
						value={coachTeam ?? "Brak przypisanej drużyny"}
						last
					/>
				</Card.Content>
			</Card>
		);
	}

	if (profile?.role === "fan") {
		return (
			<Card style={profileStyles.card}>
				<Card.Content style={profileStyles.cardContent}>
					<Text style={profileStyles.sectionTitle}>
						Oficjalny Kibic & Sympatyk GKS Strzegowo
					</Text>
					<ProfileInfoRow
						icon="bullhorn-outline"
						label="Status konta"
						value="Dostęp do aktualności, tabel ligowych i meczów Seniorów"
					/>
					<ProfileInfoRow
						icon="bell-ring-outline"
						label="Powiadomienia PUSH"
						value="Włączone: Nowości klubowe oraz powiadomienia o meczach Seniorów"
						last
					/>
				</Card.Content>
			</Card>
		);
	}

	return null;
}
