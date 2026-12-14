import React from "react";
import { ScrollView, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
	Button,
	Dialog,
	Portal,
	Text,
	TextInput,
} from "react-native-paper";

import { COLORS } from "../../css/colors";
import { ProfileTeam } from "../../types/profile";
import { profileStyles } from "./ProfileStyles";

type AddChildDialogProps = {
	visible: boolean;
	firstName: string;
	lastName: string;
	birthYear: string;
	suggestedTeam: ProfileTeam | null;
	loading: boolean;
	onDismiss: () => void;
	onFirstNameChange: (value: string) => void;
	onLastNameChange: (value: string) => void;
	onBirthYearChange: (value: string) => void;
	onSubmit: () => void;
};

export function AddChildDialog({
	visible,
	firstName,
	lastName,
	birthYear,
	suggestedTeam,
	loading,
	onDismiss,
	onFirstNameChange,
	onLastNameChange,
	onBirthYearChange,
	onSubmit,
}: AddChildDialogProps) {
	return (
		<Portal>
			<Dialog
				visible={visible}
				onDismiss={onDismiss}
				style={profileStyles.addChildDialog}
			>
				<Dialog.Title style={profileStyles.addChildTitle}>
					Dodaj dziecko do klubu
				</Dialog.Title>
				<Dialog.Content style={profileStyles.addChildContent}>
					<ScrollView
						style={profileStyles.addChildScroll}
						showsVerticalScrollIndicator
						keyboardShouldPersistTaps="handled"
					>
						<TextInput
							label="Imię dziecka"
							value={firstName}
							onChangeText={onFirstNameChange}
							mode="outlined"
							style={profileStyles.addChildInput}
							outlineColor={COLORS.border}
							activeOutlineColor={COLORS.primary}
							textColor={COLORS.textDark}
						/>
						<TextInput
							label="Nazwisko dziecka"
							value={lastName}
							onChangeText={onLastNameChange}
							mode="outlined"
							style={profileStyles.addChildInput}
							outlineColor={COLORS.border}
							activeOutlineColor={COLORS.primary}
							textColor={COLORS.textDark}
						/>
						<TextInput
							label="Rok urodzenia dziecka"
							value={birthYear}
							onChangeText={(value) =>
								onBirthYearChange(value.replace(/[^0-9]/g, ""))
							}
							keyboardType="numeric"
							mode="outlined"
							style={profileStyles.addChildYearInput}
							outlineColor={COLORS.border}
							activeOutlineColor={COLORS.primary}
							textColor={COLORS.textDark}
						/>
						<Text style={profileStyles.addChildSuggestedLabel}>
							Sugerowana grupa dziecka:
						</Text>
						<View style={profileStyles.addChildSuggestedTeam}>
							<MaterialCommunityIcons
								name="lock-outline"
								size={20}
								color={COLORS.primary}
							/>
							<Text style={profileStyles.addChildSuggestedText}>
								{suggestedTeam?.name ?? "Grupę zweryfikuje administrator"}
							</Text>
						</View>
						<Text style={profileStyles.addChildHint}>
							To sugestia. Przypisanie zatwierdza administrator.
						</Text>
					</ScrollView>
				</Dialog.Content>
				<Dialog.Actions>
					<Button onPress={onDismiss}>Anuluj</Button>
					<Button
						mode="contained"
						onPress={onSubmit}
						loading={loading}
						disabled={loading}
						buttonColor={COLORS.primary}
					>
						Zapisz
					</Button>
				</Dialog.Actions>
			</Dialog>
		</Portal>
	);
}
