import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
	View,
	StyleSheet,
	ScrollView,
	ActivityIndicator,
	RefreshControl,
	ImageBackground,
	TouchableOpacity,
	Alert,
	Animated,
	FlatList,
	Dimensions,
} from "react-native";
import {
	Card,
	Text,
	Button,
} from "react-native-paper";
import { MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";
import EventEditor, {
	type EventEditorLocation,
} from "../../components/schedule/EventEditor";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import {
	getTeamShortName,
	isActiveAcademyTeam,
} from "../../constants/teams";
import { Team, Training, Match } from "../../types";
import {
	compareScheduleDates,
	createTrainingDateTimePayloadFromForm,
	formatScheduleDateTime,
	getEventDateKey,
	getScheduleDateKey,
	getWarsawWallClock,
	parseScheduleDate,
	parseTrainingDateForForm,
	isValidDateKey,
} from "../../lib/schedule";
import {
	logPushNotificationError,
	sendExpoPushNotification,
} from "../../lib/notifications";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CALENDAR_PADDING = 12;
const DAY_GAP = 6;
// 5 dni widocznych na ekranie (2 po lewej, obecny na środku, 2 po prawej)
const DAY_ITEM_WIDTH = Math.floor((SCREEN_WIDTH - CALENDAR_PADDING * 2 - 4 * DAY_GAP) / 5);
const DAY_TOTAL_ITEM_WIDTH = DAY_ITEM_WIDTH + DAY_GAP;

const VIEW_OPTIONS = [
	{
		id: "day",
		label: "Wybrany dzień",
		sublabel: "Wydarzenia z kalendarza",
		icon: "calendar-today",
	},
	{
		id: "trainings",
		label: "Wszystkie treningi",
		sublabel: "Pełny harmonogram",
		icon: "soccer",
	},
	{
		id: "matches",
		label: "Wszystkie mecze",
		sublabel: "Terminarz i wyniki",
		icon: "trophy-outline",
	},
];

export default function TrainingScreen() {
	const { user, profile } = useAuth();
	const [activeTab, setActiveTab] = useState<string>("day"); // "day" | "trainings" | "matches"
	const [trainings, setTrainings] = useState<Training[]>([]);
	const [matches, setMatches] = useState<Match[]>([]);
	const [teams, setTeams] = useState<Team[]>([]);
	const [parentTeamIds, setParentTeamIds] = useState<number[]>([]);
	const [selectedParentTeamId, setSelectedParentTeamId] = useState<string>("all");
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);

	// Dzisiejsza data jako klucz YYYY-MM-DD
	const todayDateKey = useMemo(() => {
		return getWarsawWallClock(new Date())?.dateKey ?? "";
	}, []);

	// Wybrany dzień na kalendarzu (domyślnie Dzisiaj)
	const [selectedDateKey, setSelectedDateKey] = useState<string>(todayDateKey);

	// Stan formularza wydarzenia
	const [dialogVisible, setDialogVisible] = useState(false);
	const [showPastTrainings, setShowPastTrainings] = useState(false);
	const [showPastMatches, setShowPastMatches] = useState(false);
	const [editEventId, setEditEventId] = useState<number | null>(null);
	const [eventType, setEventType] = useState<"training" | "match">("training");
	const [formTitle, setFormTitle] = useState("");
	const [formDescription, setFormDescription] = useState("");
	const [formCoach, setFormCoach] = useState("");
	const [formTrainingDateKey, setFormTrainingDateKey] = useState<string>("");
	const [formTrainingHour, setFormTrainingHour] = useState("17:00");
	const [formLocation, setFormLocation] = useState("");
	const [formMaxCapacity, setFormMaxCapacity] = useState("15");
	const [formTeamId, setFormTeamId] = useState("");
	const [formOpponent, setFormOpponent] = useState("");
	const [formDate, setFormDate] = useState("");
	const [formResult, setFormResult] = useState("");
	const [formError, setFormError] = useState("");
	const [actionLoading, setActionLoading] = useState(false);

	const isCoachOrAdmin = profile?.role === "admin" || profile?.role === "coach";
	const isTrainingDateValid =
		createTrainingDateTimePayloadFromForm(
			formTrainingDateKey,
			formTrainingHour,
		) !== null;
	const calendarListRef = useRef<FlatList>(null);
	const fadeAnim = useState(new Animated.Value(1))[0];
	const slideAnim = useState(new Animated.Value(0))[0];

	// Generowanie dni kalendarza (-14 do +45)
	const calendarDays = useMemo(() => {
		const days = [];
		const baseParts = todayDateKey.split("-").map(Number);
		const base = new Date(Date.UTC(
			baseParts[0],
			baseParts[1] - 1,
			baseParts[2],
		));

		const dayNamesShort = ["ND", "PN", "WT", "ŚR", "CZ", "PT", "SO"];
		const dayNamesFull = ["Niedziela", "Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota"];
		const monthNames = [
			"stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca",
			"lipca", "sierpnia", "września", "października", "listopada", "grudnia"
		];
		const monthNamesNom = [
			"Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec",
			"Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"
		];

		for (let i = -14; i <= 45; i++) {
			const d = new Date(base);
			d.setUTCDate(base.getUTCDate() + i);

			const y = d.getUTCFullYear();
			const m = String(d.getUTCMonth() + 1).padStart(2, "0");
			const dayNum = String(d.getUTCDate()).padStart(2, "0");
			const key = `${y}-${m}-${dayNum}`;

			days.push({
				date: d,
				dateKey: key,
				dayOfWeekShort: dayNamesShort[d.getUTCDay()],
				dayOfWeekFull: dayNamesFull[d.getUTCDay()],
				dayNumber: d.getUTCDate(),
				monthName: monthNames[d.getUTCMonth()],
				monthNameNom: monthNamesNom[d.getUTCMonth()],
				year: y,
				isToday: key === todayDateKey,
				index: i + 14,
			});
		}
		return days;
	}, [todayDateKey]);

	const selectedDayInfo = useMemo(() => {
		return calendarDays.find((d) => d.dateKey === selectedDateKey) || calendarDays[14];
	}, [calendarDays, selectedDateKey]);

	const handleTabChange = (newTab: string) => {
		if (newTab === activeTab) return;
		Animated.parallel([
			Animated.timing(fadeAnim, {
				toValue: 0,
				duration: 100,
				useNativeDriver: true,
			}),
			Animated.timing(slideAnim, {
				toValue: -6,
				duration: 100,
				useNativeDriver: true,
			}),
		]).start(() => {
			setActiveTab(newTab);
			slideAnim.setValue(8);
			Animated.parallel([
				Animated.timing(fadeAnim, {
					toValue: 1,
					duration: 150,
					useNativeDriver: true,
				}),
				Animated.timing(slideAnim, {
					toValue: 0,
					duration: 150,
					useNativeDriver: true,
				}),
			]).start();
		});
	};

	const fetchTeams = useCallback(async () => {
		try {
			const { data, error } = await supabase.from("teams").select("*").order("id", { ascending: true });
			if (error) throw error;
			const fetchedTeams = data || [];
			setTeams(fetchedTeams);
			return fetchedTeams;
		} catch (err) {
			console.error("Error fetching teams:", err);
			throw err;
		}
	}, []);

	// Drużyny, którymi dany użytkownik zarządza (dla Admina wszystkie, dla Trenera tylko te, w których jest przypisany)
	const managedTeams = useMemo(() => {
		const academyTeams = teams.filter(isActiveAcademyTeam);
		if (profile?.role === "admin") {
			return academyTeams;
		}
		if (profile?.role === "coach") {
			return academyTeams.filter(
				(t) => t.coach_id === user?.id || t.id === profile?.team_id
			);
		}
		return [];
	}, [teams, profile, user]);

	// Sprawdzenie czy trener/admin może zarządzać danym wydarzeniem (treningiem lub meczem)
	const canManageEvent = (teamId: number | null) => {
		const eventTeam = teams.find((team) => team.id === teamId);
		if (!eventTeam || !isActiveAcademyTeam(eventTeam)) return false;
		if (profile?.role === "admin") return true;
		if (profile?.role === "coach") {
			if (!teamId) return false;
			return managedTeams.some((t) => t.id === teamId);
		}
		return false;
	};

	const fetchData = useCallback(async () => {
		try {
			const fetchedTeams = await fetchTeams();
			let trainingQuery = supabase.from("trainings").select("*");
			let matchQuery = supabase.from("matches").select("*");

			let visibleTeamIds: number[] = [];
			setParentTeamIds([]);

			if (!isCoachOrAdmin) {
				if (profile?.role === "parent") {
					const { data: relations, error: relationsError } = await supabase
						.from("parent_children")
						.select("child_id")
						.eq("parent_id", profile.id);
					if (relationsError) throw relationsError;

					const childIds = Array.from(
						new Set((relations || []).map((relation) => relation.child_id))
					);

					if (childIds.length > 0) {
						const { data: childProfiles, error: profilesError } = await supabase
							.from("profiles")
							.select("id, team_id")
							.in("id", childIds);
						if (profilesError) throw profilesError;

						visibleTeamIds = Array.from(
							new Set(
								(childProfiles || [])
									.map((child) => child.team_id)
									.filter((teamId): teamId is number => teamId !== null)
							)
						).filter((teamId) => fetchedTeams.some((team) => team.id === teamId));
					}

					setParentTeamIds(visibleTeamIds);
				} else if (user && profile?.role !== "fan" && profile?.team_id) {
					visibleTeamIds = [profile.team_id];
				}

				const teamFilter = visibleTeamIds.length > 0
					? `team_id.is.null,team_id.in.(${visibleTeamIds.join(",")})`
					: "team_id.is.null";
				trainingQuery = trainingQuery.or(teamFilter);
				matchQuery = matchQuery.or(teamFilter);
			}

			const { data: trainingsData, error: tError } = await trainingQuery.order("id", { ascending: true });
			const { data: matchesData, error: mError } = await matchQuery.order("match_date", { ascending: true });

			if (tError) throw tError;
			if (mError) throw mError;

			setTrainings(trainingsData || []);
			setMatches(matchesData || []);
		} catch (error) {
			console.error("Error fetching schedule data:", error);
		} finally {
			setLoading(false);
			setRefreshing(false);
		}
	}, [fetchTeams, isCoachOrAdmin, profile, user]);

	useEffect(() => {
		const refreshTimer = setTimeout(() => {
			void fetchData();
		}, 0);
		return () => clearTimeout(refreshTimer);
	}, [fetchData]);

	const parentTeams = useMemo(
		() => teams.filter((team) => parentTeamIds.includes(team.id)),
		[teams, parentTeamIds]
	);

	const effectiveParentTeamId =
		selectedParentTeamId === "all" ||
		parentTeams.some((team) => team.id === Number(selectedParentTeamId))
			? selectedParentTeamId
			: "all";

	const visibleTrainings = useMemo(() => {
		if (profile?.role !== "parent" || effectiveParentTeamId === "all") return trainings;
		const teamId = Number(effectiveParentTeamId);
		return trainings.filter((training) => training.team_id === null || training.team_id === teamId);
	}, [trainings, profile, effectiveParentTeamId]);

	const visibleMatches = useMemo(() => {
		if (profile?.role !== "parent" || effectiveParentTeamId === "all") return matches;
		const teamId = Number(effectiveParentTeamId);
		return matches.filter((match) => match.team_id === null || match.team_id === teamId);
	}, [matches, profile, effectiveParentTeamId]);

	useEffect(() => {
		if (!loading && calendarListRef.current) {
			setTimeout(() => {
				const todayIndex = 14;
				calendarListRef.current?.scrollToIndex({
					index: Math.max(0, todayIndex - 2),
					animated: true,
				});
			}, 300);
		}
	}, [loading]);

	const onRefresh = () => {
		setRefreshing(true);
		fetchData();
	};

	const selectedDayTrainings = useMemo(() => {
		return visibleTrainings
			.filter((t) => getEventDateKey(t, "training") === selectedDateKey)
			.sort((left, right) => compareScheduleDates(left, right, "training"));
	}, [visibleTrainings, selectedDateKey]);

	const selectedDayMatches = useMemo(() => {
		return visibleMatches
			.filter((m) => getEventDateKey(m, "match") === selectedDateKey)
			.sort((left, right) => compareScheduleDates(left, right, "match"));
	}, [visibleMatches, selectedDateKey]);

	const totalEventsOnSelectedDay = selectedDayTrainings.length + selectedDayMatches.length;

	const hasTrainingsOnDate = (dateKey: string) => {
		return visibleTrainings.some((t) => getEventDateKey(t, "training") === dateKey);
	};

	const hasMatchesOnDate = (dateKey: string) => {
		return visibleMatches.some((m) => getEventDateKey(m, "match") === dateKey);
	};

	const handleSelectDate = (dateKey: string, index: number) => {
		setSelectedDateKey(dateKey);
		calendarListRef.current?.scrollToIndex({
			index: Math.max(0, index - 2),
			animated: true,
		});
	};

	const handleJumpToToday = () => {
		setSelectedDateKey(todayDateKey);
		const todayIndex = 14;
		calendarListRef.current?.scrollToIndex({
			index: Math.max(0, todayIndex - 2),
			animated: true,
		});
	};

	const handleShiftWeek = (direction: "prev" | "next") => {
		const currentIndex = calendarDays.findIndex((d) => d.dateKey === selectedDateKey);
		const targetIndex = direction === "next" ? Math.min(calendarDays.length - 1, currentIndex + 7) : Math.max(0, currentIndex - 7);
		const targetDay = calendarDays[targetIndex];
		if (targetDay) {
			setSelectedDateKey(targetDay.dateKey);
			calendarListRef.current?.scrollToIndex({
				index: Math.max(0, targetIndex - 2),
				animated: true,
			});
		}
	};

	const CLUB_LOCATIONS: EventEditorLocation[] = [
		{
			id: "stadion",
			name: "Stadion Miejski w Strzegowie",
			address: "Stadion Miejski, ul. Sportowa 4",
			icon: "stadium",
		},
		{
			id: "orlik_1",
			name: "Orlik nr 1 przy SP",
			address: "Orlik nr 1 przy SP, ul. Wojska Polskiego 1",
			icon: "soccer-field",
		},
		{
			id: "orlik_2",
			name: "Orlik Gminny (Parkowa)",
			address: "Orlik Gminny, ul. Parkowa 2",
			icon: "soccer-field",
		},
		{
			id: "hala",
			name: "Hala Sportowa przy SP",
			address: "Hala Sportowa, ul. Wojska Polskiego 1",
			icon: "stadium-variant",
		},
		{
			id: "wyjazd",
			name: "Mecz wyjazdowy / Inny adres",
			address: "",
			icon: "map-marker-outline",
		},
	];

	const processEvents = (eventsList: any[], type: "training" | "match") => {
		const todayKey = getWarsawWallClock(new Date())?.dateKey ?? "";

		const upcoming: { event: any; date: Date | null }[] = [];
		const past: { event: any; date: Date | null }[] = [];

		eventsList.forEach((e) => {
			const d = parseScheduleDate(e, type);
			const dateKey = getScheduleDateKey(d);
			if (!d || !dateKey) {
				upcoming.push({ event: e, date: null });
			} else if (dateKey >= todayKey) {
				upcoming.push({ event: e, date: d });
			} else {
				past.push({ event: e, date: d });
			}
		});

		upcoming.sort((a, b) => {
			return compareScheduleDates(a.event, b.event, type);
		});

		past.sort((a, b) => {
			return compareScheduleDates(a.event, b.event, type, "desc");
		});

		return { upcoming, past };
	};

	const openAddDialog = () => {
		if (managedTeams.length === 0) {
			Alert.alert(
				"Brak aktywnej grupy akademii",
				"Nie ma aktywnej grupy akademii, dla której można dodać wydarzenie."
			);
			return;
		}

		setEditEventId(null);
		setEventType("training");
		const coachName = profile ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim() : "";
		const defaultTeamId = managedTeams[0].id.toString();
		const teamObj = teams.find(t => t.id.toString() === defaultTeamId);
		setFormTitle(teamObj ? `Trening ${teamObj.name}` : "Trening piłkarski");
		setFormDescription("");
		setFormCoach(coachName);

		const initialDateKey =
			isValidDateKey(selectedDateKey) ? selectedDateKey : todayDateKey;
		setFormTrainingDateKey(initialDateKey);
		setFormTrainingHour("17:00");
		setFormLocation(CLUB_LOCATIONS[1].address);
		setFormMaxCapacity("15");
		setFormTeamId(defaultTeamId);
		setFormOpponent("");
		setFormDate(`${selectedDateKey} 17:00`);
		setFormResult("");
		setFormError("");
		setDialogVisible(true);
	};

	const openEditDialog = (event: any, type: "training" | "match") => {
		if (!canManageEvent(event.team_id)) {
			Alert.alert(
				"Brak uprawnień",
				"Możesz edytować tylko wydarzenia aktywnych grup akademii, do których masz dostęp."
			);
			return;
		}

		setEditEventId(event.id);
		setEventType(type);
		setFormError("");

		if (type === "training") {
			setFormTitle(event.title || "");
			setFormDescription(event.description || "");
			setFormCoach(event.coach || "");
			const trainingDate =
				parseTrainingDateForForm(event, selectedDateKey);
			const dateKey =
				trainingDate?.dateKey ??
				(isValidDateKey(selectedDateKey) ? selectedDateKey : todayDateKey);
			setFormTrainingDateKey(dateKey);
			setFormTrainingHour(trainingDate?.hour ?? "17:00");
			setFormLocation(event.location || "");
			setFormMaxCapacity(event.max_capacity?.toString() || "15");
			setFormTeamId(event.team_id?.toString() || "");
		} else {
			setFormTeamId(event.team_id?.toString() || "");
			setFormOpponent(event.opponent || "");
			const d = new Date(event.match_date);
			const yr = d.getFullYear();
			const mo = String(d.getMonth() + 1).padStart(2, "0");
			const dy = String(d.getDate()).padStart(2, "0");
			const hr = String(d.getHours()).padStart(2, "0");
			const mn = String(d.getMinutes()).padStart(2, "0");
			setFormDate(`${yr}-${mo}-${dy} ${hr}:${mn}`);
			setFormLocation(event.location || "");
			setFormResult(event.result || "");
		}

		setDialogVisible(true);
	};

	const closeEventDialog = () => {
		setDialogVisible(false);
		setFormError("");
	};

	const handleAddOrEditEvent = async () => {
		if (actionLoading) return;

		if (!formTeamId) {
			setFormError("Proszę wybrać zespół.");
			return;
		}

		const selectedTeamIdNum = parseInt(formTeamId);
		if (!managedTeams.some((t) => t.id === selectedTeamIdNum)) {
			setFormError("Wybierz aktywną grupę akademii, którą możesz zarządzać.");
			return;
		}

		setActionLoading(true);
		setFormError("");

		try {
			const trainingDateTime = createTrainingDateTimePayloadFromForm(
				formTrainingDateKey,
				formTrainingHour,
			);
			let pushTitle = "";
			let pushBody = "";

			if (editEventId !== null) {
				if (eventType === "training") {
					if (!formTitle || !trainingDateTime || !formLocation) {
						throw new Error("Proszę wypełnić Tytuł, Termin oraz Miejsce");
					}
					const { error } = await supabase
						.from("trainings")
						.update({
							title: formTitle,
							description: formDescription,
							coach: formCoach,
							...trainingDateTime,
							location: formLocation,
							max_capacity: parseInt(formMaxCapacity) || 15,
							team_id: parseInt(formTeamId),
						})
						.eq("id", editEventId);
					if (error) throw error;
					pushTitle = "Zaktualizowano trening";
					pushBody = `${formTitle.trim()} - ${formTrainingDateKey} ${formTrainingHour}`;
				} else {
					if (!formOpponent || !formDate || !formLocation) {
						throw new Error("Proszę wypełnić Przeciwnika, Datę meczu oraz Miejsce");
					}
					const { error } = await supabase
						.from("matches")
						.update({
							team_id: parseInt(formTeamId),
							opponent: formOpponent,
							match_date: new Date(formDate).toISOString(),
							location: formLocation,
							result: formResult || null,
						})
						.eq("id", editEventId);
					if (error) throw error;
					pushTitle = "Zaktualizowano mecz";
					pushBody = `${formOpponent.trim()} - ${formDate}`;
				}
			} else {
				if (eventType === "training") {
					if (!formTitle || !formLocation) {
						throw new Error("Proszę wypełnić Tytuł oraz Miejsce");
					}
					if (!trainingDateTime) {
						throw new Error("Proszę wybrać poprawną datę i godzinę treningu");
					}
					const { error } = await supabase.from("trainings").insert([
						{
							title: formTitle,
							description: formDescription,
							coach: formCoach,
							...trainingDateTime,
							location: formLocation,
							max_capacity: parseInt(formMaxCapacity) || 15,
							team_id: parseInt(formTeamId),
						},
					]);
					if (error) throw error;
					pushTitle = "Dodano nowy trening";
					pushBody = `${formTitle.trim()} - ${formTrainingDateKey} ${formTrainingHour}`;
				} else {
					if (!formOpponent || !formDate || !formLocation) {
						throw new Error("Proszę wypełnić Przeciwnika, Datę meczu oraz Miejsce");
					}
					const { error } = await supabase.from("matches").insert([
						{
							team_id: parseInt(formTeamId),
							opponent: formOpponent,
							match_date: new Date(formDate).toISOString(),
							location: formLocation,
							result: formResult || null,
						},
					]);
					if (error) throw error;
					pushTitle = "Dodano nowy mecz";
					pushBody = `${formOpponent.trim()} - ${formDate}`;
				}
			}

			void sendExpoPushNotification({
				title: pushTitle,
				body: pushBody,
				data: {
					screen: "/training",
					type: eventType,
				},
				targetTeamIds: [selectedTeamIdNum],
			}).catch((error) => {
				logPushNotificationError(error);
				Alert.alert(
					"Wydarzenie zapisane",
					"Nie udało się dostarczyć części lub wszystkich powiadomień push.",
				);
			});

			if (eventType === "training") {
				const savedDateKey = trainingDateTime
					? getScheduleDateKey(new Date(trainingDateTime.starts_at))
					: null;
				if (savedDateKey) {
					setSelectedDateKey(savedDateKey);
				}
			}

			await fetchData();
			closeEventDialog();
		} catch (err: any) {
			setFormError(err.message || "Wystąpił błąd zapisu");
		} finally {
			setActionLoading(false);
		}
	};

	const confirmDeleteEvent = (event: any, type: "training" | "match") => {
		if (!canManageEvent(event.team_id)) {
			Alert.alert(
				"Brak uprawnień",
				"Możesz usuwać tylko wydarzenia aktywnych grup akademii, do których masz dostęp."
			);
			return;
		}

		Alert.alert(
			"Usuwanie wydarzenia",
			"Czy na pewno chcesz usunąć to wydarzenie z terminarza?",
			[
				{ text: "Anuluj", style: "cancel" },
				{
					text: "Usuń",
					style: "destructive",
					onPress: async () => {
						try {
							const table = type === "training" ? "trainings" : "matches";
							const { error } = await supabase.from(table).delete().eq("id", event.id);
							if (error) throw error;
							fetchData();
						} catch (err) {
							console.error("Error deleting event:", err);
							Alert.alert("Błąd", "Nie udało się usunąć wydarzenia");
						}
					},
				},
			]
		);
	};

	const getTeamName = (teamId: number | null) => {
		if (!teamId) return "Wszystkie grupy";
		const team = teams.find((t) => t.id === teamId);
		return team ? team.name : `Grupa #${teamId}`;
	};

	if (loading) {
		return (
			<View style={styles.loadingContainer}>
				<ActivityIndicator size="large" color={COLORS.primary} />
			</View>
		);
	}

	const renderTrainingCard = (training: Training) => {
		let swipeableRef: SwipeableMethods | null = null;
		const canManage = isCoachOrAdmin && canManageEvent(training.team_id);

		const renderRightActions = () => (
			<View style={styles.swipeActionsContainer}>
				<TouchableOpacity
					style={[styles.swipeActionBtn, styles.editActionBtn]}
					onPress={() => {
						swipeableRef?.close();
						openEditDialog(training, "training");
					}}
				>
					<MaterialIcons name="edit" size={22} color={COLORS.white} />
					<Text style={styles.swipeActionText}>Edytuj</Text>
				</TouchableOpacity>
				<TouchableOpacity
					style={[styles.swipeActionBtn, styles.deleteActionBtn]}
					onPress={() => {
						swipeableRef?.close();
						confirmDeleteEvent(training, "training");
					}}
				>
					<MaterialIcons name="delete" size={22} color={COLORS.white} />
					<Text style={styles.swipeActionText}>Usuń</Text>
				</TouchableOpacity>
			</View>
		);

		const card = (
			<Card style={styles.eventCard}>
				<Card.Content style={styles.cardContent}>
					<View style={styles.eventTopRow}>
						<View style={styles.timeTag}>
							<MaterialCommunityIcons name="clock-outline" size={15} color={COLORS.primary} />
							<Text style={styles.timeTagText}>
								{formatScheduleDateTime(training, "training", training.time)}
							</Text>
						</View>
						<View style={styles.teamTag}>
							<Text style={styles.teamTagText} numberOfLines={1}>{getTeamName(training.team_id)}</Text>
						</View>
					</View>

					<Text style={styles.eventTitle}>{training.title}</Text>

					<View style={styles.eventBottomRow}>
						<View style={styles.metaChip}>
							<MaterialCommunityIcons name="map-marker-outline" size={15} color={COLORS.textLight} />
							<Text style={styles.metaChipText} numberOfLines={1}>
								{training.location.replace(", 06-540 Strzegowo", "")}
							</Text>
						</View>

						<View style={styles.metaChip}>
							<MaterialCommunityIcons name="account-tie" size={15} color={COLORS.textLight} />
							<Text style={styles.metaChipText}>{training.coach}</Text>
						</View>
					</View>
				</Card.Content>
			</Card>
		);

		if (canManage) {
			return (
				<ReanimatedSwipeable
					key={`tr-${training.id}`}
					ref={(ref) => {
						swipeableRef = ref;
					}}
					renderRightActions={renderRightActions}
					friction={2}
					overshootRight={false}
				>
					{card}
				</ReanimatedSwipeable>
			);
		}
		return <View key={`tr-${training.id}`}>{card}</View>;
	};

	const renderMatchCard = (match: Match) => {
		let swipeableRef: SwipeableMethods | null = null;
		const canManage = isCoachOrAdmin && canManageEvent(match.team_id);

		const renderRightActions = () => (
			<View style={styles.swipeActionsContainer}>
				<TouchableOpacity
					style={[styles.swipeActionBtn, styles.editActionBtn]}
					onPress={() => {
						swipeableRef?.close();
						openEditDialog(match, "match");
					}}
				>
					<MaterialIcons name="edit" size={22} color={COLORS.white} />
					<Text style={styles.swipeActionText}>Edytuj</Text>
				</TouchableOpacity>
				<TouchableOpacity
					style={[styles.swipeActionBtn, styles.deleteActionBtn]}
					onPress={() => {
						swipeableRef?.close();
						confirmDeleteEvent(match, "match");
					}}
				>
					<MaterialIcons name="delete" size={22} color={COLORS.white} />
					<Text style={styles.swipeActionText}>Usuń</Text>
				</TouchableOpacity>
			</View>
		);

		const card = (
			<Card style={[styles.eventCard, styles.matchCard]}>
				<Card.Content style={styles.cardContent}>
					<View style={styles.eventTopRow}>
						<View style={styles.matchTag}>
							<MaterialCommunityIcons name="trophy-outline" size={15} color="#d97706" />
							<Text style={styles.matchTagText}>MECZ LIGOWY</Text>
						</View>
						<View style={styles.teamTag}>
							<Text style={styles.teamTagText} numberOfLines={1}>{getTeamName(match.team_id)}</Text>
						</View>
					</View>

					<View style={styles.matchVsRow}>
						<Text style={styles.homeTeamText}>GKS Strzegowo</Text>
						<View style={styles.vsBadge}>
							<Text style={styles.vsBadgeText}>VS</Text>
						</View>
						<Text style={styles.awayTeamText}>{match.opponent}</Text>
					</View>

					{match.result ? (
						<View style={styles.resultPill}>
							<Text style={styles.resultPillText}>Wynik: {match.result}</Text>
						</View>
					) : null}

					<View style={styles.eventBottomRow}>
						<View style={styles.metaChip}>
							<MaterialCommunityIcons name="calendar-clock" size={15} color={COLORS.textLight} />
							<Text style={styles.metaChipText}>{formatScheduleDateTime(match, "match")}</Text>
						</View>

						<View style={styles.metaChip}>
							<MaterialCommunityIcons name="map-marker-outline" size={15} color={COLORS.textLight} />
							<Text style={styles.metaChipText} numberOfLines={1}>
								{match.location.replace(", 06-540 Strzegowo", "")}
							</Text>
						</View>
					</View>
				</Card.Content>
			</Card>
		);

		if (canManage) {
			return (
				<ReanimatedSwipeable
					key={`mt-${match.id}`}
					ref={(ref) => {
						swipeableRef = ref;
					}}
					renderRightActions={renderRightActions}
					friction={2}
					overshootRight={false}
				>
					{card}
				</ReanimatedSwipeable>
			);
		}
		return <View key={`mt-${match.id}`}>{card}</View>;
	};

	return (
		<ImageBackground
			source={require("../assets/logo_gks.png")}
			style={styles.container}
			imageStyle={styles.backgroundImageStyle}
		>
			{/* Kalendarz Dni (Date Carousel) */}
			<View style={styles.calendarHeaderContainer}>
				<View style={styles.monthHeaderRow}>
					<View style={styles.monthTitleWrapper}>
						<MaterialCommunityIcons name="calendar-month" size={22} color={COLORS.primary} />
						<Text style={styles.monthTitleText}>
							{selectedDayInfo.monthNameNom} {selectedDayInfo.year}
						</Text>
					</View>

					<View style={styles.monthNavButtons}>
						<TouchableOpacity
							activeOpacity={0.7}
							style={styles.monthNavBtn}
							onPress={() => handleShiftWeek("prev")}
						>
							<MaterialIcons name="chevron-left" size={24} color={COLORS.textDark} />
						</TouchableOpacity>

						<TouchableOpacity
							activeOpacity={0.7}
							style={styles.todayQuickBtn}
							onPress={handleJumpToToday}
						>
							<Text style={styles.todayQuickBtnText}>Dziś</Text>
						</TouchableOpacity>

						<TouchableOpacity
							activeOpacity={0.7}
							style={styles.monthNavBtn}
							onPress={() => handleShiftWeek("next")}
						>
							<MaterialIcons name="chevron-right" size={24} color={COLORS.textDark} />
						</TouchableOpacity>
					</View>
				</View>

				<FlatList
					ref={calendarListRef}
					data={calendarDays}
					keyExtractor={(item) => item.dateKey}
					horizontal
					showsHorizontalScrollIndicator={false}
					contentContainerStyle={styles.calendarListContent}
					getItemLayout={(_, index) => ({
						length: DAY_TOTAL_ITEM_WIDTH,
						offset: DAY_TOTAL_ITEM_WIDTH * index,
						index,
					})}
					renderItem={({ item, index }) => {
						const isSelected = item.dateKey === selectedDateKey;
						const hasTraining = hasTrainingsOnDate(item.dateKey);
						const hasMatch = hasMatchesOnDate(item.dateKey);

						return (
							<TouchableOpacity
								activeOpacity={0.8}
								onPress={() => handleSelectDate(item.dateKey, index)}
								style={[
									styles.dayItem,
									isSelected && styles.dayItemActive,
									item.isToday && !isSelected && styles.dayItemToday,
								]}
							>
								<Text
									style={[
										styles.dayOfWeekText,
										isSelected ? styles.dayOfWeekTextActive : styles.dayOfWeekTextInactive,
									]}
								>
									{item.dayOfWeekShort}
								</Text>

								<Text
									style={[
										styles.dayNumberText,
										isSelected ? styles.dayNumberTextActive : styles.dayNumberTextInactive,
									]}
								>
									{item.dayNumber}
								</Text>

								<View style={styles.dotsRow}>
									{hasTraining && (
										<View
											style={[
												styles.eventDot,
												isSelected ? styles.trainingDotActive : styles.trainingDot,
											]}
										/>
									)}
									{hasMatch && (
										<View
											style={[
												styles.eventDot,
												isSelected ? styles.matchDotActive : styles.matchDot,
											]}
										/>
									)}
								</View>
							</TouchableOpacity>
						);
					}}
				/>
			</View>

			{/* SZYBKI PRZEŁĄCZNIK WIDOKÓW (DZIEŃ / TRENINGI / MECZE) */}
			<View style={styles.viewModeContainer}>
				<View style={styles.quickTabsRow}>
					{VIEW_OPTIONS.map((tab) => {
						const isActive = activeTab === tab.id;
						const count =
							tab.id === "trainings"
								? ` (${visibleTrainings.length})`
								: tab.id === "matches"
									? ` (${visibleMatches.length})`
									: "";

						return (
							<TouchableOpacity
								key={tab.id}
								activeOpacity={0.85}
								onPress={() => handleTabChange(tab.id)}
								style={[styles.quickTabBtn, isActive && styles.quickTabBtnActive]}
							>
								<MaterialCommunityIcons
									name={tab.icon as any}
									size={18}
									color={isActive ? COLORS.white : COLORS.textDark}
									style={{ marginRight: 4 }}
								/>
								<Text
									style={[styles.quickTabBtnText, isActive && styles.quickTabBtnTextActive]}
									numberOfLines={1}
								>
									{tab.id === "day" ? "Dzień" : tab.id === "trainings" ? "Treningi" : "Mecze"}
									{count}
								</Text>
							</TouchableOpacity>
						);
					})}
				</View>

				{profile?.role === "parent" && parentTeams.length > 1 && (
					<View style={styles.parentFilterSection}>
						<Text style={styles.parentFilterLabel}>Terminy dla:</Text>
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.parentFilterRow}
						>
							<TouchableOpacity
								activeOpacity={0.8}
								onPress={() => setSelectedParentTeamId("all")}
								style={[
									styles.parentFilterChip,
									effectiveParentTeamId === "all" && styles.parentFilterChipActive,
								]}
							>
								<Text
									style={[
										styles.parentFilterChipText,
										effectiveParentTeamId === "all" && styles.parentFilterChipTextActive,
									]}
								>
									Wszystkie moje dzieci
								</Text>
							</TouchableOpacity>

							{parentTeams.map((team) => {
								const isActive = effectiveParentTeamId === team.id.toString();
								return (
									<TouchableOpacity
										key={team.id}
										activeOpacity={0.8}
										onPress={() => setSelectedParentTeamId(team.id.toString())}
										style={[
											styles.parentFilterChip,
											isActive && styles.parentFilterChipActive,
										]}
									>
										<Text
											style={[
												styles.parentFilterChipText,
												isActive && styles.parentFilterChipTextActive,
											]}
										>
											{getTeamShortName(team)}
										</Text>
									</TouchableOpacity>
								);
							})}
						</ScrollView>
					</View>
				)}
			</View>

			<Animated.View style={{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
				<ScrollView
					contentContainerStyle={styles.scrollContainer}
					refreshControl={
						<RefreshControl
							refreshing={refreshing}
							onRefresh={onRefresh}
							colors={[COLORS.primary]}
						/>
					}
					keyboardShouldPersistTaps="handled"
				>
					{/* DUŻY, WYGODNY PRZYCISK DLA TRENERÓW / ADMINA */}
					{isCoachOrAdmin && (
						<TouchableOpacity
							activeOpacity={0.85}
							onPress={openAddDialog}
							style={styles.heroAddButton}
						>
							<MaterialIcons name="add-circle" size={24} color={COLORS.white} style={{ marginRight: 8 }} />
							<Text style={styles.heroAddButtonText}>Dodaj trening lub mecz</Text>
						</TouchableOpacity>
					)}

					{profile?.role === "parent" && parentTeamIds.length === 0 && (
						<View style={styles.parentEmptyNotice}>
							<MaterialCommunityIcons name="account-child-outline" size={22} color={COLORS.primary} />
							<View style={{ flex: 1 }}>
								<Text style={styles.parentEmptyNoticeTitle}>Brak przypisanej grupy dziecka</Text>
								<Text style={styles.parentEmptyNoticeText}>
									Pokazujemy tylko ogólne wydarzenia akademii, bez terminarzy innych grup.
								</Text>
							</View>
						</View>
					)}

					{/* 1. WIDOK WYBRANEGO DNIA */}
					{activeTab === "day" && (
						<View>
							<View style={styles.daySummaryHeader}>
								<Text style={styles.daySummaryTitle}>
									{selectedDayInfo.dayOfWeekFull}, {selectedDayInfo.dayNumber} {selectedDayInfo.monthName}
								</Text>
								<Text style={styles.daySummarySubtitle}>
									{totalEventsOnSelectedDay === 0
										? "Brak zaplanowanych wydarzeń"
										: `${totalEventsOnSelectedDay} zaplanowane wydarzenia`}
								</Text>
							</View>

							{totalEventsOnSelectedDay === 0 ? (
								<Card style={styles.emptyCard}>
									<Card.Content style={styles.emptyContent}>
										<MaterialCommunityIcons
											name="calendar-blank-outline"
											size={48}
											color={COLORS.textLight}
											style={{ marginBottom: 10 }}
										/>
										<Text style={styles.emptyTitle}>Brak wydarzeń w tym dniu</Text>
										<Text style={styles.emptySubtext}>
											Wybierz inny dzień z kalendarza lub sprawdź pełną listę treningów i meczów.
										</Text>
										{isCoachOrAdmin && (
											<Button
												mode="outlined"
												icon="plus"
												onPress={openAddDialog}
												style={{ marginTop: 12, borderRadius: 10 }}
												textColor={COLORS.primary}
											>
												Zaplanuj trening na ten dzień
											</Button>
										)}
									</Card.Content>
								</Card>
							) : (
								<View>
									{selectedDayMatches.map((m) => renderMatchCard(m))}
									{selectedDayTrainings.map((t) => renderTrainingCard(t))}
								</View>
							)}
						</View>
					)}

					{/* 2. WIDOK WSZYSTKICH TRENINGÓW */}
					{activeTab === "trainings" && (() => {
						const { upcoming, past } = processEvents(visibleTrainings, "training");
						if (upcoming.length === 0 && past.length === 0) {
							return (
								<Card style={styles.emptyCard}>
									<Card.Content style={styles.emptyContent}>
										<Text style={styles.emptyTitle}>Brak zaplanowanych treningów</Text>
									</Card.Content>
								</Card>
							);
						}

						return (
							<View>
								<Text style={styles.sectionHeaderTitle}>Nadchodzące treningi ({upcoming.length})</Text>
								{upcoming.map((u) => renderTrainingCard(u.event))}

								{past.length > 0 && (
									<View style={{ marginTop: 16 }}>
										<TouchableOpacity
											activeOpacity={0.7}
											onPress={() => setShowPastTrainings(!showPastTrainings)}
											style={styles.pastToggleBtn}
										>
											<Text style={styles.pastToggleText}>
												{showPastTrainings ? "Ukryj minione treningi" : `Pokaż minione treningi (${past.length})`}
											</Text>
											<MaterialIcons
												name={showPastTrainings ? "keyboard-arrow-up" : "keyboard-arrow-down"}
												size={22}
												color={COLORS.textLight}
											/>
										</TouchableOpacity>
										{showPastTrainings && past.map((p) => renderTrainingCard(p.event))}
									</View>
								)}
							</View>
						);
					})()}

					{/* 3. WIDOK WSZYSTKICH MECZÓW */}
					{activeTab === "matches" && (() => {
						const { upcoming, past } = processEvents(visibleMatches, "match");
						if (upcoming.length === 0 && past.length === 0) {
							return (
								<Card style={styles.emptyCard}>
									<Card.Content style={styles.emptyContent}>
										<Text style={styles.emptyTitle}>Brak zaplanowanych meczów</Text>
									</Card.Content>
								</Card>
							);
						}

						return (
							<View>
								<Text style={styles.sectionHeaderTitle}>Nadchodzące mecze ({upcoming.length})</Text>
								{upcoming.map((u) => renderMatchCard(u.event))}

								{past.length > 0 && (
									<View style={{ marginTop: 16 }}>
										<TouchableOpacity
											activeOpacity={0.7}
											onPress={() => setShowPastMatches(!showPastMatches)}
											style={styles.pastToggleBtn}
										>
											<Text style={styles.pastToggleText}>
												{showPastMatches ? "Ukryj minione mecze" : `Pokaż minione mecze (${past.length})`}
											</Text>
											<MaterialIcons
												name={showPastMatches ? "keyboard-arrow-up" : "keyboard-arrow-down"}
												size={22}
												color={COLORS.textLight}
											/>
										</TouchableOpacity>
										{showPastMatches && past.map((p) => renderMatchCard(p.event))}
									</View>
								)}
							</View>
						);
					})()}
				</ScrollView>
			</Animated.View>

			{dialogVisible ? <EventEditor
				visible={dialogVisible}
				editEventId={editEventId}
				eventType={eventType}
				onEventTypeChange={setEventType}
				managedTeams={managedTeams}
				coachRole={profile?.role === "coach"}
				teamName={getTeamName}
				locations={CLUB_LOCATIONS}
				todayDateKey={todayDateKey}
				formTeamId={formTeamId}
				onFormTeamIdChange={setFormTeamId}
				formTitle={formTitle}
				onFormTitleChange={setFormTitle}
				formDescription={formDescription}
				onFormDescriptionChange={setFormDescription}
				formCoach={formCoach}
				onFormCoachChange={setFormCoach}
				formTrainingDateKey={formTrainingDateKey}
				onFormTrainingDateKeyChange={setFormTrainingDateKey}
				formTrainingHour={formTrainingHour}
				onFormTrainingHourChange={setFormTrainingHour}
				formLocation={formLocation}
				onFormLocationChange={setFormLocation}
				formMaxCapacity={formMaxCapacity}
				onFormMaxCapacityChange={setFormMaxCapacity}
				formOpponent={formOpponent}
				onFormOpponentChange={setFormOpponent}
				formDate={formDate}
				onFormDateChange={setFormDate}
				formResult={formResult}
				onFormResultChange={setFormResult}
				formError={formError}
				onFormErrorClear={() => setFormError("")}
				isTrainingDateValid={isTrainingDateValid}
				actionLoading={actionLoading}
				onClose={closeEventDialog}
				onSubmit={() => void handleAddOrEditEvent()}
			/> : null}
		</ImageBackground>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: COLORS.background,
	},
	backgroundImageStyle: {
		opacity: 0.04,
		resizeMode: "cover",
	},
	loadingContainer: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		backgroundColor: COLORS.background,
	},
	calendarHeaderContainer: {
		backgroundColor: COLORS.white,
		paddingTop: 10,
		paddingBottom: 10,
		borderBottomWidth: 1,
		borderBottomColor: "#e2e8f0",
	},
	monthHeaderRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingHorizontal: 16,
		marginBottom: 8,
	},
	monthTitleWrapper: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	monthTitleText: {
		fontFamily: FONTS.bold,
		fontSize: 16,
		color: COLORS.textDark,
	},
	monthNavButtons: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	monthNavBtn: {
		width: 32,
		height: 32,
		borderRadius: 16,
		backgroundColor: "#f8fafc",
		justifyContent: "center",
		alignItems: "center",
		borderWidth: 1,
		borderColor: "#e2e8f0",
	},
	todayQuickBtn: {
		backgroundColor: "#eff6ff",
		paddingHorizontal: 12,
		paddingVertical: 5,
		borderRadius: 10,
		borderWidth: 1,
		borderColor: "#bfdbfe",
	},
	todayQuickBtnText: {
		fontFamily: FONTS.bold,
		fontSize: 12,
		color: COLORS.primary,
	},
	calendarListContent: {
		paddingHorizontal: CALENDAR_PADDING,
		gap: DAY_GAP,
	},
	dayItem: {
		width: DAY_ITEM_WIDTH,
		height: 70,
		borderRadius: 14,
		backgroundColor: "#f8fafc",
		justifyContent: "center",
		alignItems: "center",
		borderWidth: 1,
		borderColor: "#e2e8f0",
	},
	dayItemActive: {
		backgroundColor: COLORS.primary,
		borderColor: COLORS.primaryDark,
		elevation: 3,
		shadowColor: COLORS.primary,
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.3,
		shadowRadius: 5,
	},
	dayItemToday: {
		borderColor: COLORS.primary,
		borderWidth: 1.5,
		backgroundColor: "#eff6ff",
	},
	dayOfWeekText: {
		fontFamily: FONTS.semiBold,
		fontSize: 11,
		marginBottom: 2,
	},
	dayOfWeekTextActive: {
		color: "rgba(255,255,255,0.85)",
	},
	dayOfWeekTextInactive: {
		color: COLORS.textLight,
	},
	dayNumberText: {
		fontFamily: FONTS.extraBold,
		fontSize: 18,
		lineHeight: 22,
	},
	dayNumberTextActive: {
		color: COLORS.white,
	},
	dayNumberTextInactive: {
		color: COLORS.textDark,
	},
	dotsRow: {
		flexDirection: "row",
		marginTop: 3,
		gap: 3,
		height: 5,
		alignItems: "center",
	},
	eventDot: {
		width: 4.5,
		height: 4.5,
		borderRadius: 2.25,
	},
	trainingDot: {
		backgroundColor: COLORS.primary,
	},
	trainingDotActive: {
		backgroundColor: COLORS.white,
	},
	matchDot: {
		backgroundColor: "#f59e0b",
	},
	matchDotActive: {
		backgroundColor: "#fbbf24",
	},
	viewModeContainer: {
		backgroundColor: COLORS.white,
		paddingHorizontal: 16,
		paddingVertical: 10,
		borderBottomWidth: 1,
		borderBottomColor: "#e2e8f0",
	},
	quickTabsRow: {
		flexDirection: "row",
		gap: 8,
	},
	quickTabBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		paddingVertical: 10,
		borderRadius: 10,
		backgroundColor: "#f1f5f9",
		borderWidth: 1,
		borderColor: "#e2e8f0",
	},
	quickTabBtnActive: {
		backgroundColor: COLORS.primary,
		borderColor: COLORS.primaryDark,
	},
	quickTabBtnText: {
		fontFamily: FONTS.semiBold,
		fontSize: 12.5,
		color: COLORS.textDark,
	},
	quickTabBtnTextActive: {
		color: COLORS.white,
		fontFamily: FONTS.bold,
	},
	parentFilterSection: {
		marginTop: 10,
	},
	parentFilterLabel: {
		fontFamily: FONTS.medium,
		fontSize: 12,
		color: COLORS.textLight,
		marginBottom: 6,
	},
	parentFilterRow: {
		gap: 8,
		paddingRight: 16,
	},
	parentFilterChip: {
		paddingHorizontal: 12,
		paddingVertical: 8,
		borderRadius: 18,
		borderWidth: 1,
		borderColor: "#cbd5e1",
		backgroundColor: "#f8fafc",
	},
	parentFilterChipActive: {
		borderColor: COLORS.primary,
		backgroundColor: COLORS.primary,
	},
	parentFilterChipText: {
		fontFamily: FONTS.semiBold,
		fontSize: 12,
		color: COLORS.textDark,
	},
	parentFilterChipTextActive: {
		color: COLORS.white,
	},
	scrollContainer: {
		padding: 16,
		paddingTop: 12,
		paddingBottom: 40,
	},
	heroAddButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: COLORS.primary,
		borderRadius: 14,
		paddingVertical: 14,
		marginBottom: 16,
		elevation: 3,
		shadowColor: COLORS.primary,
		shadowOffset: { width: 0, height: 3 },
		shadowOpacity: 0.3,
		shadowRadius: 5,
	},
	heroAddButtonText: {
		fontFamily: FONTS.bold,
		fontSize: 15,
		color: COLORS.white,
	},
	parentEmptyNotice: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		padding: 12,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: "#bfdbfe",
		backgroundColor: "#eff6ff",
		marginBottom: 16,
	},
	parentEmptyNoticeTitle: {
		fontFamily: FONTS.bold,
		fontSize: 13,
		color: COLORS.textDark,
	},
	parentEmptyNoticeText: {
		fontFamily: FONTS.regular,
		fontSize: 12,
		lineHeight: 17,
		color: COLORS.textLight,
		marginTop: 1,
	},
	daySummaryHeader: {
		marginBottom: 12,
	},
	daySummaryTitle: {
		fontFamily: FONTS.bold,
		fontSize: 16,
		color: COLORS.textDark,
	},
	daySummarySubtitle: {
		fontFamily: FONTS.regular,
		fontSize: 12.5,
		color: COLORS.textLight,
		marginTop: 1,
	},
	sectionHeaderTitle: {
		fontFamily: FONTS.bold,
		fontSize: 15.5,
		color: COLORS.textDark,
		marginBottom: 10,
	},
	eventCard: {
		backgroundColor: COLORS.white,
		borderRadius: 14,
		marginBottom: 10,
		elevation: 2,
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 1 },
		shadowOpacity: 0.05,
		shadowRadius: 3,
		borderWidth: 1,
		borderColor: "#e2e8f0",
	},
	matchCard: {
		borderColor: "#fef3c7",
	},
	cardContent: {
		padding: 12,
	},
	eventTopRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginBottom: 6,
	},
	timeTag: {
		flexDirection: "row",
		alignItems: "center",
		backgroundColor: "#eff6ff",
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 6,
		gap: 4,
	},
	timeTagText: {
		fontFamily: FONTS.bold,
		fontSize: 12.5,
		color: COLORS.primary,
	},
	matchTag: {
		flexDirection: "row",
		alignItems: "center",
		backgroundColor: "#fef3c7",
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 6,
		gap: 4,
	},
	matchTagText: {
		fontFamily: FONTS.bold,
		fontSize: 11,
		color: "#d97706",
		letterSpacing: 0.5,
	},
	teamTag: {
		backgroundColor: "#f8fafc",
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 6,
		borderWidth: 1,
		borderColor: "#e2e8f0",
		maxWidth: "45%",
	},
	teamTagText: {
		fontFamily: FONTS.medium,
		fontSize: 11.5,
		color: COLORS.textDark,
	},
	eventTitle: {
		fontFamily: FONTS.bold,
		fontSize: 15.5,
		color: COLORS.textDark,
		marginBottom: 8,
	},
	matchVsRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 4,
		marginBottom: 6,
	},
	homeTeamText: {
		fontFamily: FONTS.bold,
		fontSize: 14.5,
		color: COLORS.primary,
		flex: 1,
	},
	vsBadge: {
		backgroundColor: "#f1f5f9",
		paddingHorizontal: 7,
		paddingVertical: 2,
		borderRadius: 4,
		marginHorizontal: 6,
	},
	vsBadgeText: {
		fontFamily: FONTS.bold,
		fontSize: 10.5,
		color: COLORS.textLight,
	},
	awayTeamText: {
		fontFamily: FONTS.bold,
		fontSize: 14.5,
		color: COLORS.textDark,
		flex: 1,
		textAlign: "right",
	},
	resultPill: {
		backgroundColor: "#ecfdf5",
		paddingVertical: 3,
		paddingHorizontal: 8,
		borderRadius: 6,
		alignSelf: "center",
		marginBottom: 6,
	},
	resultPillText: {
		fontFamily: FONTS.bold,
		fontSize: 12.5,
		color: "#059669",
	},
	eventBottomRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingTop: 6,
		borderTopWidth: 1,
		borderTopColor: "#f8fafc",
	},
	metaChip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 3,
		flex: 1,
	},
	metaChipText: {
		fontFamily: FONTS.regular,
		fontSize: 12,
		color: COLORS.textLight,
	},
	emptyCard: {
		backgroundColor: COLORS.white,
		borderRadius: 14,
		paddingVertical: 22,
		borderWidth: 1,
		borderColor: "#e2e8f0",
	},
	emptyContent: {
		alignItems: "center",
		paddingHorizontal: 16,
	},
	emptyTitle: {
		fontFamily: FONTS.bold,
		fontSize: 15.5,
		color: COLORS.textDark,
		marginBottom: 4,
	},
	emptySubtext: {
		fontFamily: FONTS.regular,
		fontSize: 13,
		color: COLORS.textLight,
		textAlign: "center",
		lineHeight: 18,
	},
	pastToggleBtn: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		backgroundColor: "#f1f5f9",
		padding: 12,
		borderRadius: 10,
		marginBottom: 10,
	},
	pastToggleText: {
		fontFamily: FONTS.medium,
		fontSize: 13,
		color: COLORS.textDark,
	},
	swipeActionsContainer: {
		flexDirection: "row",
		marginBottom: 10,
		borderRadius: 14,
		overflow: "hidden",
		marginLeft: 8,
	},
	swipeActionBtn: {
		justifyContent: "center",
		alignItems: "center",
		width: 70,
		paddingHorizontal: 6,
	},
	editActionBtn: {
		backgroundColor: "#2563eb",
	},
	deleteActionBtn: {
		backgroundColor: "#dc2626",
	},
	swipeActionText: {
		fontFamily: FONTS.semiBold,
		fontSize: 11,
		color: COLORS.white,
		marginTop: 2,
	},
});
