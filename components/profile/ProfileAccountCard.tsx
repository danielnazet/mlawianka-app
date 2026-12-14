import React from "react";
import { Card, Text } from "react-native-paper";

import { Profile } from "../../types/profile";
import { ProfileInfoRow } from "./ProfileInfoRow";
import { profileStyles } from "./ProfileStyles";

type ProfileAccountCardProps = {
	profile: Profile | null;
	userEmail?: string | null;
};

const formatJoinDate = (dateString?: string | null) => {
	if (!dateString) {
		return "Brak danych";
	}

	return new Date(dateString).toLocaleDateString("pl-PL", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});
};

export function ProfileAccountCard({
	profile,
	userEmail,
}: ProfileAccountCardProps) {
	return (
		<Card style={profileStyles.card}>
			<Card.Content style={profileStyles.cardContent}>
				<Text style={profileStyles.sectionTitle}>Informacje o koncie</Text>
				<ProfileInfoRow
					icon="email-outline"
					label="Adres e-mail"
					value={profile?.email ?? userEmail ?? "Brak danych"}
				/>
				<ProfileInfoRow
					icon="calendar-outline"
					label="Data dołączenia"
					value={formatJoinDate(profile?.created_at)}
					last
				/>
			</Card.Content>
		</Card>
	);
}
