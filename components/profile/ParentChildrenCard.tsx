import React from "react";
import { View } from "react-native";
import { Avatar, Button, Card, Text } from "react-native-paper";

import { COLORS } from "../../css/colors";
import { getProfileInitials } from "../../lib/profile";
import { ProfileChild } from "../../types/profile";
import { profileStyles } from "./ProfileStyles";

type ParentChildrenCardProps = {
	childProfiles: ProfileChild[];
	onAddChild: () => void;
};

export function ParentChildrenCard({
	childProfiles,
	onAddChild,
}: ParentChildrenCardProps) {
	const getAgeLabel = (child: ProfileChild) => {
		const age =
			child.age ??
			(child.birth_year
				? new Date().getFullYear() - child.birth_year
				: null);

		return age !== null ? ` • ${age} lat` : "";
	};

	return (
		<Card style={profileStyles.card}>
			<Card.Content style={profileStyles.cardContent}>
				<View style={profileStyles.parentHeader}>
					<View>
						<Text style={profileStyles.sectionEyebrow}>Rodzina w klubie</Text>
						<Text style={[profileStyles.sectionTitle, profileStyles.parentTitle]}>
							Moje dzieci
						</Text>
					</View>
					<View style={profileStyles.childCountBadge}>
						<Text style={profileStyles.childCountText}>
							{childProfiles.length}
						</Text>
					</View>
				</View>

				{childProfiles.length > 0 ? (
					<View style={profileStyles.childrenList}>
						{childProfiles.map((child) => (
							<View
							key={child.id}
							accessible
							accessibilityLabel={`${child.first_name} ${child.last_name}, ${child.team?.name ?? "grupa oczekuje na przypisanie"}${getAgeLabel(child)}`}
							style={profileStyles.childCard}
							>
								<Avatar.Text
									size={48}
									label={
										getProfileInitials(child.first_name, child.last_name) ||
										"D"
									}
									style={profileStyles.childAvatar}
									labelStyle={profileStyles.childAvatarLabel}
								/>
								<View style={profileStyles.childContent}>
									<Text style={profileStyles.childName}>
										{child.first_name} {child.last_name}
									</Text>
									<Text style={profileStyles.childMeta}>
										{child.team?.name ?? "Grupa oczekuje na przypisanie"}
										{getAgeLabel(child)}
									</Text>
									<View
										style={[
											profileStyles.childStatus,
											!child.team && profileStyles.childStatusPending,
										]}
									>
										<Text
											style={[
												profileStyles.childStatusText,
												!child.team && profileStyles.childStatusPendingText,
											]}
										>
											{child.team ? "Przypisane do grupy" : "Weryfikacja przypisania"}
										</Text>
									</View>
								</View>
							</View>
						))}
					</View>
				) : (
					<View style={profileStyles.childrenEmpty}>
						<Avatar.Icon
							size={48}
							icon="account-child-outline"
							style={profileStyles.childrenEmptyIcon}
							color={COLORS.primary}
						/>
						<Text style={profileStyles.childrenEmptyTitle}>
							Dodaj swoje pierwsze dziecko
						</Text>
						<Text style={profileStyles.childrenEmptyText}>
							Po dodaniu zobaczysz tu grupę i status przypisania.
						</Text>
					</View>
				)}
				<Button
					mode="contained"
					icon="plus"
					onPress={onAddChild}
					buttonColor={COLORS.primary}
					style={profileStyles.addChildButton}
					contentStyle={profileStyles.addChildButtonContent}
					labelStyle={profileStyles.addChildButtonLabel}
					accessibilityLabel="Dodaj dziecko do klubu"
				>
					Dodaj dziecko
				</Button>
			</Card.Content>
		</Card>
	);
}
