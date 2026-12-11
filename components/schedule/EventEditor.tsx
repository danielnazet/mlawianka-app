import React, { useMemo, useState } from "react";
import {
	ActivityIndicator,
	KeyboardAvoidingView,
	Modal,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	View,
} from "react-native";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import DateTimePickerModal from "react-native-modal-datetime-picker";
import { Text, TextInput } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import {
	formatCalendarMonthLabel,
	formatTrainingDateTimeFromForm,
	getCalendarMonthDays,
	getCalendarMonthKey,
	isValidDateKey,
	shiftCalendarMonth,
} from "../../lib/schedule";
import type { Team } from "../../types";

export type EventEditorLocation = {
	id: string;
	name: string;
	address: string;
	icon: string;
};

type EventEditorProps = {
	visible: boolean;
	editEventId: number | null;
	eventType: "training" | "match";
	onEventTypeChange: (type: "training" | "match") => void;
	managedTeams: Team[];
	coachRole: boolean;
	teamName: (teamId: number | null) => string;
	locations: EventEditorLocation[];
	todayDateKey: string;
	formTeamId: string;
	onFormTeamIdChange: (value: string) => void;
	formTitle: string;
	onFormTitleChange: (value: string) => void;
	formDescription: string;
	onFormDescriptionChange: (value: string) => void;
	formCoach: string;
	onFormCoachChange: (value: string) => void;
	formTrainingDateKey: string;
	onFormTrainingDateKeyChange: (value: string) => void;
	formTrainingHour: string;
	onFormTrainingHourChange: (value: string) => void;
	formLocation: string;
	onFormLocationChange: (value: string) => void;
	formMaxCapacity: string;
	onFormMaxCapacityChange: (value: string) => void;
	formOpponent: string;
	onFormOpponentChange: (value: string) => void;
	formDate: string;
	onFormDateChange: (value: string) => void;
	formResult: string;
	onFormResultChange: (value: string) => void;
	formError: string;
	onFormErrorClear: () => void;
	isTrainingDateValid: boolean;
	actionLoading: boolean;
	onClose: () => void;
	onSubmit: () => void;
};

const TRAINING_TEMPLATES = [
	"Trening techniczny",
	"Trening taktyczny",
	"Trening motoryczny",
	"Gry wewnętrzne",
	"Trening bramkarski",
	"Zajęcia ogólnorozwojowe",
];

const TRAINING_HOURS = [
	"15:30",
	"16:00",
	"16:30",
	"17:00",
	"17:30",
	"18:00",
	"18:30",
	"19:00",
	"19:30",
];

function EditorSection({
	number,
	title,
	helper,
	children,
}: {
	number: string;
	title: string;
	helper?: string;
	children: React.ReactNode;
}) {
	return (
		<View style={styles.section}>
			<View style={styles.sectionHeading}>
				<View style={styles.sectionNumber}>
					<Text style={styles.sectionNumberText}>{number}</Text>
				</View>
				<View style={styles.sectionHeadingText}>
					<Text style={styles.sectionTitle}>{title}</Text>
					{helper ? <Text style={styles.sectionHelper}>{helper}</Text> : null}
				</View>
			</View>
			{children}
		</View>
	);
}

function SelectButton({
	icon,
	label,
	value,
	open,
	onPress,
	accessibilityLabel,
}: {
	icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
	label: string;
	value: string;
	open: boolean;
	onPress: () => void;
	accessibilityLabel: string;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityState={{ expanded: open }}
			accessibilityLabel={accessibilityLabel}
			onPress={onPress}
			style={({ pressed }) => [
				styles.selectButton,
				open && styles.selectButtonOpen,
				pressed && styles.pressed,
			]}
		>
			<MaterialCommunityIcons name={icon} size={21} color={COLORS.primary} />
			<View style={styles.selectButtonText}>
				<Text style={styles.selectButtonLabel}>{label}</Text>
				<Text style={styles.selectButtonValue} numberOfLines={2}>
					{value}
				</Text>
			</View>
			<MaterialIcons
				name={open ? "keyboard-arrow-up" : "keyboard-arrow-down"}
				size={23}
				color={COLORS.textLight}
			/>
		</Pressable>
	);
}

function OptionRow({
	icon,
	label,
	subtitle,
	selected,
	onPress,
}: {
	icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
	label: string;
	subtitle?: string;
	selected: boolean;
	onPress: () => void;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityState={{ selected }}
			accessibilityLabel={`${label}${selected ? ", wybrano" : ""}`}
			onPress={onPress}
			style={({ pressed }) => [
				styles.optionRow,
				selected && styles.optionRowSelected,
				pressed && styles.pressed,
			]}
		>
			<MaterialCommunityIcons
				name={icon}
				size={19}
				color={selected ? COLORS.primary : COLORS.textLight}
			/>
			<View style={styles.optionText}>
				<Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
					{label}
				</Text>
				{subtitle ? <Text style={styles.optionSubtitle}>{subtitle}</Text> : null}
			</View>
			{selected ? <MaterialIcons name="check-circle" size={20} color={COLORS.primary} /> : null}
		</Pressable>
	);
}

export default function EventEditor({
	visible,
	editEventId,
	eventType,
	onEventTypeChange,
	managedTeams,
	coachRole,
	teamName,
	locations,
	todayDateKey,
	formTeamId,
	onFormTeamIdChange,
	formTitle,
	onFormTitleChange,
	formDescription,
	onFormDescriptionChange,
	formCoach,
	onFormCoachChange,
	formTrainingDateKey,
	onFormTrainingDateKeyChange,
	formTrainingHour,
	onFormTrainingHourChange,
	formLocation,
	onFormLocationChange,
	formMaxCapacity,
	onFormMaxCapacityChange,
	formOpponent,
	onFormOpponentChange,
	formDate,
	onFormDateChange,
	formResult,
	onFormResultChange,
	formError,
	onFormErrorClear,
	isTrainingDateValid,
	actionLoading,
	onClose,
	onSubmit,
}: EventEditorProps) {
	const [teamOpen, setTeamOpen] = useState(false);
	const [templateOpen, setTemplateOpen] = useState(false);
	const [hourOpen, setHourOpen] = useState(false);
	const [locationOpen, setLocationOpen] = useState(false);
	const [calendarOpen, setCalendarOpen] = useState(false);
	const [additionalOpen, setAdditionalOpen] = useState(false);
	const [matchPickerVisible, setMatchPickerVisible] = useState(false);
	const [calendarMonth, setCalendarMonth] = useState(
		getCalendarMonthKey(formTrainingDateKey) ?? todayDateKey.slice(0, 7),
	);
	const [calendarGridWidth, setCalendarGridWidth] = useState(308);

	const calendarDays = useMemo(
		() => getCalendarMonthDays(calendarMonth) ?? [],
		[calendarMonth],
	);
	const calendarDayWidth = Math.floor(calendarGridWidth / 7);
	const selectedLocation = locations.find(
		(location) =>
			location.address === formLocation ||
			(!location.address && formLocation === "Mecz wyjazdowy"),
	);
	const submitLabel = `${editEventId !== null ? "Zapisz" : "Dodaj"} ${
		eventType === "training" ? "trening" : "mecz"
	}`;
	const title = editEventId !== null
		? eventType === "training"
			? "Edytuj trening"
			: "Edytuj mecz"
		: "Dodaj wydarzenie";

	const closeOpenSelections = () => {
		setTeamOpen(false);
		setTemplateOpen(false);
		setHourOpen(false);
		setLocationOpen(false);
	};

	const selectTrainingDay = (dateKey: string) => {
		if (!isValidDateKey(dateKey)) return;
		onFormTrainingDateKeyChange(dateKey);
		setCalendarMonth(dateKey.slice(0, 7));
		onFormErrorClear();
	};

	const changeEventType = (type: "training" | "match") => {
		onEventTypeChange(type);
		closeOpenSelections();
		setCalendarOpen(false);
		setMatchPickerVisible(false);
		onFormErrorClear();
	};

	const closeEditor = () => {
		if (!actionLoading) onClose();
	};

	return (
		<Modal
			visible={visible}
			transparent
			animationType="slide"
			statusBarTranslucent
			onRequestClose={closeEditor}
		>
			<KeyboardAvoidingView
				style={styles.backdrop}
				behavior={Platform.OS === "ios" ? "padding" : undefined}
			>
				<SafeAreaView style={styles.sheet} edges={["top", "bottom"]}>
					<View style={styles.header}>
						<View style={styles.headerText}>
							<Text style={styles.eyebrow}>TERMINARZ</Text>
							<Text style={styles.title}>{title}</Text>
						</View>
						<Pressable
							accessibilityRole="button"
							accessibilityLabel="Zamknij edytor wydarzenia"
							disabled={actionLoading}
							onPress={closeEditor}
							style={({ pressed }) => [
								styles.closeButton,
								pressed && styles.pressed,
							]}
						>
							<MaterialIcons name="close" size={24} color={COLORS.textDark} />
						</Pressable>
					</View>

					<ScrollView
						style={styles.scroll}
						contentContainerStyle={styles.scrollContent}
						keyboardShouldPersistTaps="handled"
						showsVerticalScrollIndicator
					>
						{editEventId === null ? (
							<EditorSection
								number="1"
								title="Typ wydarzenia"
								helper="Wybierz, co chcesz dodać do terminarza."
							>
								<View style={styles.typeCards}>
									<Pressable
										accessibilityRole="button"
										accessibilityState={{ selected: eventType === "training" }}
										accessibilityLabel="Wybierz trening"
										onPress={() => changeEventType("training")}
										style={({ pressed }) => [
											styles.typeCard,
											eventType === "training" && styles.typeCardSelected,
											pressed && styles.pressed,
										]}
									>
										<View
											style={[
												styles.typeIcon,
												eventType === "training" && styles.typeIconSelected,
											]}
										>
											<MaterialCommunityIcons
												name="soccer"
												size={25}
												color={eventType === "training" ? COLORS.white : COLORS.primary}
											/>
										</View>
										<Text
											style={[
												styles.typeLabel,
												eventType === "training" && styles.typeLabelSelected,
											]}
										>
											Trening
										</Text>
										<Text style={styles.typeHelper}>Zajęcia z grupą</Text>
									</Pressable>
									<Pressable
										accessibilityRole="button"
										accessibilityState={{ selected: eventType === "match" }}
										accessibilityLabel="Wybierz mecz"
										onPress={() => changeEventType("match")}
										style={({ pressed }) => [
											styles.typeCard,
											eventType === "match" && styles.typeCardSelected,
											pressed && styles.pressed,
										]}
									>
										<View
											style={[
												styles.typeIcon,
												eventType === "match" && styles.typeIconSelected,
											]}
										>
											<MaterialCommunityIcons
												name="trophy-outline"
												size={25}
												color={eventType === "match" ? COLORS.white : COLORS.primary}
											/>
										</View>
										<Text
											style={[
												styles.typeLabel,
												eventType === "match" && styles.typeLabelSelected,
											]}
										>
											Mecz
										</Text>
										<Text style={styles.typeHelper}>Mecz lub sparing</Text>
									</Pressable>
								</View>
							</EditorSection>
						) : null}

						<EditorSection
							number={editEventId === null ? "2" : "1"}
							title="Dla jakiej grupy"
							helper="Tylko aktywne grupy akademii, którymi zarządzasz."
						>
							{managedTeams.length <= 1 ? (
								<View style={styles.lockedTeam}>
									<MaterialCommunityIcons
										name="shield-account"
										size={21}
										color={COLORS.primary}
									/>
									<View style={styles.selectButtonText}>
										<Text style={styles.selectButtonValue}>
											{formTeamId
												? teamName(Number(formTeamId))
												: managedTeams[0]?.name || "Brak przypisanej grupy"}
										</Text>
										{coachRole ? (
											<Text style={styles.selectButtonLabel}>Twój przypisany zespół</Text>
										) : null}
									</View>
									<MaterialCommunityIcons
										name="lock-outline"
										size={19}
										color={COLORS.textLight}
									/>
								</View>
							) : (
								<>
									<SelectButton
										icon="shield-outline"
										label="Grupa / drużyna"
										value={formTeamId ? teamName(Number(formTeamId)) : "Wybierz grupę"}
										open={teamOpen}
										onPress={() => {
											setTeamOpen((open) => !open);
											setTemplateOpen(false);
											setHourOpen(false);
											setLocationOpen(false);
										}}
										accessibilityLabel="Wybierz grupę lub drużynę"
									/>
									{teamOpen ? (
										<View style={styles.optionList}>
											{managedTeams.map((team) => (
												<OptionRow
													key={team.id}
													icon="shield-outline"
													label={team.name}
													selected={formTeamId === team.id.toString()}
													onPress={() => {
														onFormTeamIdChange(team.id.toString());
														setTeamOpen(false);
														onFormErrorClear();
													}}
												/>
											))}
										</View>
									) : null}
								</>
							)}
						</EditorSection>

						<EditorSection
							number={editEventId === null ? "3" : "2"}
							title="Podstawowe dane"
							helper={
								eventType === "training"
									? "Wybierz szablon albo wpisz własną nazwę."
									: "Podaj drużynę przeciwną."
							}
						>
							{eventType === "training" ? (
								<>
									<SelectButton
										icon="whistle-outline"
										label="Szablon treningu"
										value={formTitle || "Wybierz szablon"}
										open={templateOpen}
										onPress={() => {
											setTemplateOpen((open) => !open);
											setTeamOpen(false);
											setHourOpen(false);
											setLocationOpen(false);
										}}
										accessibilityLabel="Wybierz szablon nazwy treningu"
									/>
									{templateOpen ? (
										<View style={styles.optionList}>
											{TRAINING_TEMPLATES.map((template) => (
												<OptionRow
													key={template}
													icon="whistle-outline"
													label={template}
													selected={formTitle === template}
													onPress={() => {
														onFormTitleChange(template);
														setTemplateOpen(false);
													}}
												/>
											))}
										</View>
									) : null}
									<TextInput
										label="Nazwa treningu"
										value={formTitle}
										onChangeText={onFormTitleChange}
										mode="outlined"
										placeholder="np. Trening techniczny"
										style={styles.input}
										outlineColor={COLORS.border}
										activeOutlineColor={COLORS.primary}
										left={<TextInput.Icon icon="soccer" />}
									/>
								</>
							) : (
								<TextInput
									label="Przeciwnik"
									value={formOpponent}
									onChangeText={onFormOpponentChange}
									mode="outlined"
									placeholder="np. Mławianka Mława"
									style={styles.input}
									outlineColor={COLORS.border}
									activeOutlineColor={COLORS.primary}
									left={<TextInput.Icon icon="shield-sword-outline" />}
								/>
							)}
						</EditorSection>

						<EditorSection
							number={editEventId === null ? "4" : "3"}
							title="Termin"
							helper={
								eventType === "training"
									? "Najpierw godzina, potem dzień w kalendarzu."
									: "Wybierz datę i godzinę rozpoczęcia."
							}
						>
							{eventType === "training" ? (
								<>
									<SelectButton
										icon="clock-time-four-outline"
										label="Godzina treningu"
										value={formTrainingHour}
										open={hourOpen}
										onPress={() => {
											setHourOpen((open) => !open);
											setTeamOpen(false);
											setTemplateOpen(false);
											setLocationOpen(false);
										}}
										accessibilityLabel="Wybierz godzinę treningu"
									/>
									{hourOpen ? (
										<View style={[styles.optionList, styles.hourOptions]}>
											{TRAINING_HOURS.map((hour) => (
												<Pressable
													key={hour}
													accessibilityRole="button"
													accessibilityState={{ selected: formTrainingHour === hour }}
													accessibilityLabel={`${hour}${
														formTrainingHour === hour ? ", wybrano" : ""
													}`}
													onPress={() => {
														onFormTrainingHourChange(hour);
														setHourOpen(false);
														onFormErrorClear();
													}}
													style={({ pressed }) => [
														styles.hourOption,
														formTrainingHour === hour && styles.hourOptionSelected,
														pressed && styles.pressed,
													]}
												>
													<Text
														style={[
															styles.hourOptionText,
															formTrainingHour === hour &&
																styles.hourOptionTextSelected,
														]}
													>
														{hour}
													</Text>
												</Pressable>
											))}
										</View>
									) : null}

									<Pressable
										accessibilityRole="button"
										accessibilityState={{ expanded: calendarOpen }}
										accessibilityLabel="Wybierz dzień treningu"
										onPress={() => {
											const activeDateKey = formTrainingDateKey || todayDateKey;
											setCalendarMonth(
												getCalendarMonthKey(activeDateKey) ??
													todayDateKey.slice(0, 7),
											);
											setCalendarOpen((open) => !open);
											closeOpenSelections();
											onFormErrorClear();
										}}
										style={({ pressed }) => [
											styles.selectedDateCard,
											calendarOpen && styles.selectedDateCardOpen,
											pressed && styles.pressed,
										]}
									>
										<View style={styles.selectedDateIcon}>
											<MaterialIcons name="event" size={22} color={COLORS.primary} />
										</View>
										<View style={styles.selectButtonText}>
											<Text style={styles.selectButtonLabel}>Wybrany termin</Text>
											<Text style={styles.selectedDateValue}>
												{formTrainingDateKey
													? formatTrainingDateTimeFromForm(
														formTrainingDateKey,
														formTrainingHour,
													)
													: "Wybierz dzień treningu"}
											</Text>
										</View>
										<MaterialIcons
											name={calendarOpen ? "keyboard-arrow-up" : "edit-calendar"}
											size={21}
											color={COLORS.textLight}
										/>
									</Pressable>

									{calendarOpen ? (
										<View style={styles.calendar}>
											<View style={styles.calendarHeader}>
												<Pressable
													accessibilityRole="button"
													accessibilityLabel="Poprzedni miesiąc"
													onPress={() =>
														setCalendarMonth(
															shiftCalendarMonth(calendarMonth, -1) ??
																calendarMonth,
														)
													}
													style={({ pressed }) => [
														styles.calendarArrow,
														pressed && styles.pressed,
													]}
												>
													<MaterialIcons
														name="chevron-left"
														size={25}
														color={COLORS.primary}
													/>
												</Pressable>
												<Text style={styles.calendarMonth}>
													{formatCalendarMonthLabel(calendarMonth)}
												</Text>
												<Pressable
													accessibilityRole="button"
													accessibilityLabel="Następny miesiąc"
													onPress={() =>
														setCalendarMonth(
															shiftCalendarMonth(calendarMonth, 1) ??
																calendarMonth,
														)
													}
													style={({ pressed }) => [
														styles.calendarArrow,
														pressed && styles.pressed,
													]}
												>
													<MaterialIcons
														name="chevron-right"
														size={25}
														color={COLORS.primary}
													/>
												</Pressable>
											</View>
											<View style={styles.calendarWeek}>
												{["PN", "WT", "ŚR", "CZ", "PT", "SO", "ND"].map(
													(day) => (
														<Text
															key={day}
															style={[
																styles.calendarWeekday,
																{ width: calendarDayWidth },
															]}
														>
															{day}
														</Text>
													),
												)}
											</View>
											<View
												style={styles.calendarGrid}
												onLayout={(event) =>
													setCalendarGridWidth(
														event.nativeEvent.layout.width,
													)
												}
											>
												{calendarDays.map((day) => {
													const selected = formTrainingDateKey === day.dateKey;
													const today = todayDateKey === day.dateKey;
													return (
														<Pressable
															key={day.dateKey}
															accessibilityRole="button"
															accessibilityState={{ selected }}
															accessibilityLabel={`${day.day} ${formatCalendarMonthLabel(
																getCalendarMonthKey(day.dateKey) ??
																	calendarMonth,
															)}${selected ? ", wybrany" : ""}`}
															onPress={() => selectTrainingDay(day.dateKey)}
															style={({ pressed }) => [
																styles.calendarDay,
																{ width: calendarDayWidth },
																!day.isCurrentMonth &&
																	styles.calendarDayOutside,
																today && styles.calendarDayToday,
																selected && styles.calendarDaySelected,
																pressed && styles.pressed,
															]}
														>
															<Text
																style={[
																	styles.calendarDayText,
																	!day.isCurrentMonth &&
																		styles.calendarDayTextOutside,
																	today && styles.calendarDayTextToday,
																	selected &&
																		styles.calendarDayTextSelected,
																]}
															>
																{day.day}
															</Text>
														</Pressable>
													);
												})}
											</View>
											<Pressable
												accessibilityRole="button"
												accessibilityState={{ disabled: !isTrainingDateValid }}
												disabled={!isTrainingDateValid}
												onPress={() => setCalendarOpen(false)}
												style={({ pressed }) => [
													styles.calendarConfirm,
													!isTrainingDateValid &&
														styles.calendarConfirmDisabled,
													pressed && styles.pressed,
												]}
											>
												<MaterialIcons name="check" size={20} color={COLORS.white} />
												<Text style={styles.calendarConfirmText}>
													Potwierdź dzień
												</Text>
											</Pressable>
										</View>
									) : null}
								</>
							) : (
								<Pressable
									accessibilityRole="button"
									accessibilityLabel="Wybierz termin meczu"
									onPress={() => setMatchPickerVisible(true)}
									style={({ pressed }) => [
										styles.selectedDateCard,
										pressed && styles.pressed,
									]}
								>
									<View style={styles.selectedDateIcon}>
										<MaterialIcons name="event" size={22} color={COLORS.primary} />
									</View>
									<View style={styles.selectButtonText}>
										<Text style={styles.selectButtonLabel}>Termin meczu</Text>
										<Text style={styles.selectedDateValue}>
											{formDate || "Wybierz datę i godzinę"}
										</Text>
									</View>
									<MaterialIcons name="edit-calendar" size={21} color={COLORS.textLight} />
								</Pressable>
							)}
						</EditorSection>

						<EditorSection
							number={editEventId === null ? "5" : "4"}
							title="Miejsce"
							helper="Wybierz obiekt z listy."
						>
							<SelectButton
								icon="stadium"
								label="Miejsce / obiekt"
								value={selectedLocation?.name || formLocation || "Wybierz obiekt"}
								open={locationOpen}
								onPress={() => {
									setLocationOpen((open) => !open);
									setTeamOpen(false);
									setTemplateOpen(false);
									setHourOpen(false);
								}}
								accessibilityLabel="Wybierz miejsce wydarzenia"
							/>
							{locationOpen ? (
								<View style={styles.optionList}>
									{locations.map((location) => {
										const selected =
											formLocation ===
											(location.address || "Mecz wyjazdowy");
										return (
											<OptionRow
												key={location.id}
												icon={
													location.icon as React.ComponentProps<
														typeof MaterialCommunityIcons
													>["name"]
												}
												label={location.name}
												subtitle={location.address || undefined}
												selected={selected}
												onPress={() => {
													onFormLocationChange(
														location.address || "Mecz wyjazdowy",
													);
													setLocationOpen(false);
													onFormErrorClear();
												}}
											/>
										);
									})}
								</View>
							) : null}
							{formLocation && selectedLocation?.address ? (
								<Text style={styles.locationAddress}>
									{selectedLocation.address}
								</Text>
							) : null}
						</EditorSection>

						{eventType === "training" || editEventId !== null ? (
							<EditorSection
								number={editEventId === null ? "6" : "5"}
								title="Opcje dodatkowe"
								helper="Pola nieobowiązkowe; możesz je uzupełnić później."
							>
							<Pressable
								accessibilityRole="button"
								accessibilityState={{ expanded: additionalOpen }}
								accessibilityLabel="Rozwiń opcje dodatkowe"
								onPress={() => setAdditionalOpen((open) => !open)}
								style={({ pressed }) => [
									styles.additionalToggle,
									pressed && styles.pressed,
								]}
							>
								<View style={styles.additionalToggleText}>
									<MaterialCommunityIcons
										name="tune-variant"
										size={21}
										color={COLORS.primary}
									/>
									<Text style={styles.additionalToggleLabel}>
										{additionalOpen ? "Ukryj szczegóły" : "Dodaj szczegóły"}
									</Text>
								</View>
								<MaterialIcons
									name={additionalOpen ? "keyboard-arrow-up" : "keyboard-arrow-down"}
									size={23}
									color={COLORS.textLight}
								/>
							</Pressable>

							{additionalOpen ? (
								<View style={styles.additionalFields}>
									{eventType === "training" ? (
										<>
											<TextInput
												label="Trener prowadzący"
												value={formCoach}
												onChangeText={onFormCoachChange}
												mode="outlined"
												style={styles.input}
												outlineColor={COLORS.border}
												activeOutlineColor={COLORS.primary}
												left={<TextInput.Icon icon="account-tie" />}
											/>
											<TextInput
												label="Opis"
												value={formDescription}
												onChangeText={onFormDescriptionChange}
												mode="outlined"
												multiline
												numberOfLines={3}
												placeholder="Cel treningu, uwagi lub informacje dla grupy"
												style={styles.input}
												outlineColor={COLORS.border}
												activeOutlineColor={COLORS.primary}
											/>
											<TextInput
												label="Pojemność grupy"
												value={formMaxCapacity}
												onChangeText={onFormMaxCapacityChange}
												mode="outlined"
												keyboardType="number-pad"
												placeholder="15"
												style={styles.input}
												outlineColor={COLORS.border}
												activeOutlineColor={COLORS.primary}
												left={<TextInput.Icon icon="account-group" />}
											/>
										</>
									) : editEventId !== null ? (
										<TextInput
											label="Wynik meczu (opcjonalnie)"
											value={formResult}
											onChangeText={onFormResultChange}
											mode="outlined"
											placeholder="np. 3:1"
											style={styles.input}
											outlineColor={COLORS.border}
											activeOutlineColor={COLORS.primary}
										/>
									) : null}
								</View>
								) : null}
							</EditorSection>
						) : null}
					</ScrollView>

					<View style={styles.footer}>
						{formError ? (
							<View
								style={styles.errorBanner}
								accessibilityRole="alert"
								accessibilityLiveRegion="polite"
							>
								<MaterialIcons name="error-outline" size={21} color="#b91c1c" />
								<Text style={styles.errorText}>{formError}</Text>
							</View>
						) : null}
						<Pressable
							accessibilityRole="button"
							accessibilityState={{
								disabled:
									actionLoading ||
									(eventType === "training" && !isTrainingDateValid),
								busy: actionLoading,
							}}
							accessibilityLabel={submitLabel}
							disabled={
								actionLoading ||
								(eventType === "training" && !isTrainingDateValid)
							}
							onPress={onSubmit}
							style={({ pressed }) => [
								styles.submitButton,
								(actionLoading ||
									(eventType === "training" && !isTrainingDateValid)) &&
									styles.submitButtonDisabled,
								pressed && styles.pressed,
							]}
						>
							{actionLoading ? (
								<ActivityIndicator size="small" color={COLORS.white} />
							) : (
								<>
									<MaterialCommunityIcons
										name={
											editEventId !== null
												? "check-circle"
												: eventType === "training"
													? "soccer"
													: "trophy-outline"
										}
										size={20}
										color={COLORS.white}
									/>
									<Text style={styles.submitButtonText}>{submitLabel}</Text>
								</>
							)}
						</Pressable>
					</View>
				</SafeAreaView>
			</KeyboardAvoidingView>

			<DateTimePickerModal
				isVisible={matchPickerVisible}
				mode="datetime"
				onConfirm={(date) => {
					setMatchPickerVisible(false);
					const year = date.getFullYear();
					const month = String(date.getMonth() + 1).padStart(2, "0");
					const day = String(date.getDate()).padStart(2, "0");
					const hour = String(date.getHours()).padStart(2, "0");
					const minute = date.getMinutes() < 15 || date.getMinutes() >= 45
						? "00"
						: "30";
					onFormDateChange(`${year}-${month}-${day} ${hour}:${minute}`);
				}}
				onCancel={() => setMatchPickerVisible(false)}
				locale="pl_PL"
			/>
		</Modal>
	);
}

const styles = StyleSheet.create({
	backdrop: {
		flex: 1,
		justifyContent: "flex-end",
		backgroundColor: "rgba(15, 23, 42, 0.42)",
	},
	sheet: {
		height: "96%",
		backgroundColor: COLORS.white,
		borderTopLeftRadius: 24,
		borderTopRightRadius: 24,
		overflow: "hidden",
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 20,
		paddingTop: 14,
		paddingBottom: 14,
		borderBottomWidth: 1,
		borderBottomColor: "#f1f5f9",
	},
	headerText: {
		flex: 1,
		paddingRight: 12,
	},
	eyebrow: {
		fontFamily: FONTS.bold,
		fontSize: 11,
		letterSpacing: 1.2,
		color: COLORS.primary,
		marginBottom: 2,
	},
	title: {
		fontFamily: FONTS.bold,
		fontSize: 23,
		color: COLORS.textDark,
	},
	closeButton: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#f1f5f9",
	},
	scroll: {
		flex: 1,
	},
	scrollContent: {
		paddingHorizontal: 18,
		paddingTop: 18,
		paddingBottom: 32,
		gap: 24,
	},
	section: {
		gap: 12,
	},
	sectionHeading: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 10,
	},
	sectionNumber: {
		width: 28,
		height: 28,
		borderRadius: 14,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: COLORS.primaryLight,
	},
	sectionNumberText: {
		fontFamily: FONTS.bold,
		fontSize: 13,
		color: COLORS.primary,
	},
	sectionHeadingText: {
		flex: 1,
	},
	sectionTitle: {
		fontFamily: FONTS.bold,
		fontSize: 16,
		color: COLORS.textDark,
	},
	sectionHelper: {
		fontFamily: FONTS.regular,
		fontSize: 12.5,
		lineHeight: 18,
		color: COLORS.textLight,
		marginTop: 1,
	},
	typeCards: {
		flexDirection: "row",
		gap: 10,
	},
	typeCard: {
		flex: 1,
		minHeight: 122,
		padding: 14,
		alignItems: "flex-start",
		justifyContent: "center",
		borderRadius: 16,
		borderWidth: 1.5,
		borderColor: COLORS.border,
		backgroundColor: "#f8fafc",
		gap: 6,
	},
	typeCardSelected: {
		borderColor: COLORS.primary,
		backgroundColor: COLORS.primaryLight,
	},
	typeIcon: {
		width: 44,
		height: 44,
		borderRadius: 14,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: COLORS.white,
		borderWidth: 1,
		borderColor: "#dbeafe",
	},
	typeIconSelected: {
		backgroundColor: COLORS.primary,
		borderColor: COLORS.primary,
	},
	typeLabel: {
		fontFamily: FONTS.bold,
		fontSize: 16,
		color: COLORS.textDark,
	},
	typeLabelSelected: {
		color: COLORS.primary,
	},
	typeHelper: {
		fontFamily: FONTS.regular,
		fontSize: 12,
		color: COLORS.textLight,
	},
	lockedTeam: {
		minHeight: 58,
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 14,
		paddingVertical: 10,
		borderRadius: 14,
		borderWidth: 1,
		borderColor: COLORS.border,
		backgroundColor: "#f8fafc",
		gap: 11,
	},
	selectButton: {
		minHeight: 58,
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 14,
		paddingVertical: 10,
		borderRadius: 14,
		borderWidth: 1.5,
		borderColor: COLORS.border,
		backgroundColor: "#f8fafc",
		gap: 11,
	},
	selectButtonOpen: {
		borderColor: COLORS.primary,
		backgroundColor: COLORS.white,
	},
	selectButtonText: {
		flex: 1,
	},
	selectButtonLabel: {
		fontFamily: FONTS.regular,
		fontSize: 11.5,
		color: COLORS.textLight,
		marginBottom: 2,
	},
	selectButtonValue: {
		fontFamily: FONTS.semiBold,
		fontSize: 14,
		lineHeight: 19,
		color: COLORS.textDark,
	},
	optionList: {
		borderRadius: 14,
		borderWidth: 1,
		borderColor: COLORS.border,
		backgroundColor: COLORS.white,
		overflow: "hidden",
	},
	optionRow: {
		minHeight: 50,
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 13,
		paddingVertical: 9,
		borderBottomWidth: 1,
		borderBottomColor: "#f1f5f9",
		gap: 10,
	},
	optionRowSelected: {
		backgroundColor: COLORS.primaryLight,
	},
	optionText: {
		flex: 1,
	},
	optionLabel: {
		fontFamily: FONTS.semiBold,
		fontSize: 13.5,
		color: COLORS.textDark,
	},
	optionLabelSelected: {
		color: COLORS.primary,
		fontFamily: FONTS.bold,
	},
	optionSubtitle: {
		fontFamily: FONTS.regular,
		fontSize: 11.5,
		color: COLORS.textLight,
		marginTop: 2,
	},
	input: {
		backgroundColor: COLORS.white,
		minHeight: 56,
		fontFamily: FONTS.regular,
		fontSize: 14,
	},
	hourOptions: {
		flexDirection: "row",
		flexWrap: "wrap",
		padding: 8,
		gap: 8,
	},
	hourOption: {
		minWidth: 78,
		minHeight: 46,
		flexGrow: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 12,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: COLORS.border,
		backgroundColor: "#f8fafc",
	},
	hourOptionSelected: {
		borderColor: COLORS.primary,
		backgroundColor: COLORS.primary,
	},
	hourOptionText: {
		fontFamily: FONTS.semiBold,
		fontSize: 14,
		color: COLORS.textDark,
	},
	hourOptionTextSelected: {
		color: COLORS.white,
		fontFamily: FONTS.bold,
	},
	selectedDateCard: {
		minHeight: 66,
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 14,
		paddingVertical: 11,
		borderRadius: 16,
		borderWidth: 1.5,
		borderColor: "#bfdbfe",
		backgroundColor: COLORS.primaryLight,
		gap: 11,
	},
	selectedDateCardOpen: {
		borderColor: COLORS.primary,
	},
	selectedDateIcon: {
		width: 40,
		height: 40,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: COLORS.white,
	},
	selectedDateValue: {
		fontFamily: FONTS.bold,
		fontSize: 14,
		lineHeight: 19,
		color: COLORS.primary,
	},
	calendar: {
		padding: 12,
		borderRadius: 16,
		borderWidth: 1,
		borderColor: "#dbeafe",
		backgroundColor: COLORS.white,
	},
	calendarHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 8,
	},
	calendarArrow: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: COLORS.primaryLight,
	},
	calendarMonth: {
		fontFamily: FONTS.bold,
		fontSize: 15,
		color: COLORS.textDark,
	},
	calendarWeek: {
		flexDirection: "row",
		marginBottom: 3,
	},
	calendarWeekday: {
		textAlign: "center",
		fontFamily: FONTS.semiBold,
		fontSize: 11,
		color: COLORS.textLight,
	},
	calendarGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
	},
	calendarDay: {
		minHeight: 44,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 22,
		marginVertical: 1,
	},
	calendarDayOutside: {
		opacity: 0.4,
	},
	calendarDayToday: {
		borderWidth: 1.5,
		borderColor: COLORS.primary,
	},
	calendarDaySelected: {
		backgroundColor: COLORS.primary,
		borderColor: COLORS.primary,
	},
	calendarDayText: {
		fontFamily: FONTS.semiBold,
		fontSize: 14,
		color: COLORS.textDark,
	},
	calendarDayTextOutside: {
		color: COLORS.textLight,
	},
	calendarDayTextToday: {
		color: COLORS.primary,
	},
	calendarDayTextSelected: {
		color: COLORS.white,
		fontFamily: FONTS.bold,
	},
	calendarConfirm: {
		minHeight: 48,
		marginTop: 10,
		borderRadius: 13,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: COLORS.primary,
		gap: 7,
	},
	calendarConfirmDisabled: {
		opacity: 0.45,
	},
	calendarConfirmText: {
		fontFamily: FONTS.bold,
		fontSize: 14,
		color: COLORS.white,
	},
	locationAddress: {
		fontFamily: FONTS.regular,
		fontSize: 12,
		lineHeight: 17,
		color: COLORS.textLight,
		marginTop: -5,
		paddingHorizontal: 4,
	},
	additionalToggle: {
		minHeight: 52,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		borderRadius: 14,
		borderWidth: 1,
		borderColor: COLORS.border,
		backgroundColor: "#f8fafc",
	},
	additionalToggleText: {
		flexDirection: "row",
		alignItems: "center",
		gap: 9,
	},
	additionalToggleLabel: {
		fontFamily: FONTS.semiBold,
		fontSize: 14,
		color: COLORS.textDark,
	},
	additionalFields: {
		gap: 12,
	},
	footer: {
		paddingHorizontal: 18,
		paddingTop: 12,
		paddingBottom: 14,
		borderTopWidth: 1,
		borderTopColor: COLORS.border,
		backgroundColor: COLORS.white,
		gap: 10,
	},
	errorBanner: {
		flexDirection: "row",
		alignItems: "flex-start",
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: "#fca5a5",
		backgroundColor: "#fee2e2",
		gap: 8,
	},
	errorText: {
		flex: 1,
		fontFamily: FONTS.medium,
		fontSize: 12.5,
		lineHeight: 18,
		color: "#b91c1c",
	},
	submitButton: {
		minHeight: 52,
		borderRadius: 15,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: COLORS.primary,
		gap: 8,
	},
	submitButtonDisabled: {
		opacity: 0.5,
	},
	submitButtonText: {
		fontFamily: FONTS.bold,
		fontSize: 15,
		color: COLORS.white,
	},
	pressed: {
		opacity: 0.76,
	},
});
