import React, { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text } from "react-native-paper";

import { COLORS } from "../../css/colors";
import {
	handleContactClubSponsor,
	SponsorsFullModal,
	useSponsors,
} from "../SponsorsSection";
import { profileStyles } from "./ProfileStyles";

export function SponsorProfileLinks() {
	const { sponsors } = useSponsors();
	const [modalVisible, setModalVisible] = useState(false);

	return (
		<>
			<TouchableOpacity
				accessibilityRole="button"
				accessibilityLabel="Otwórz sponsorów i partnerów klubu"
				activeOpacity={0.8}
				onPress={() => setModalVisible(true)}
				style={profileStyles.sponsorMenuRow}
			>
				<View style={profileStyles.sponsorMenuIconWrap}>
					<MaterialCommunityIcons
						name="star-shooting"
						size={20}
						color="#D97706"
					/>
				</View>
				<View style={profileStyles.sponsorMenuText}>
					<Text style={profileStyles.sponsorMenuTitle}>
						Sponsorzy i Partnerzy Klubu
					</Text>
					<Text style={profileStyles.sponsorMenuSubtitle}>
						Poznaj firmy wspierające GKS Strzegowo
					</Text>
				</View>
				<MaterialCommunityIcons
					name="chevron-right"
					size={20}
					color={COLORS.textLight}
				/>
			</TouchableOpacity>
			<SponsorsFullModal
				visible={modalVisible}
				onDismiss={() => setModalVisible(false)}
				sponsors={sponsors}
			/>
		</>
	);
}

export function BecomeSponsorLink() {
	return (
		<TouchableOpacity
			accessibilityRole="button"
			accessibilityLabel="Kontakt w sprawie sponsoringu klubu"
			activeOpacity={0.7}
			onPress={handleContactClubSponsor}
			style={profileStyles.becomeSponsorLink}
		>
			<MaterialCommunityIcons
				name="handshake-outline"
				size={15}
				color={COLORS.primary}
			/>
			<Text style={profileStyles.becomeSponsorLinkText}>
				Chcesz wesprzeć klub? Zostań sponsorem GKS
			</Text>
		</TouchableOpacity>
	);
}
