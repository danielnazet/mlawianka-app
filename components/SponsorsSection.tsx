import React, { useCallback, useEffect, useState } from "react";
import {
	View,
	Text,
	StyleSheet,
	TouchableOpacity,
	Linking,
	Image,
	Alert,
	ScrollView,
	Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { supabase } from "../lib/supabase";
import { Sponsor } from "../types";
import { COLORS } from "../css/colors";
import { FONTS } from "../css/fonts";

export const DEFAULT_FALLBACK_SPONSOR: Sponsor = {
	id: 999,
	name: "Bank Spółdzielczy w Strzegowie",
	category: "main",
	description: "Oficjalny Sponsor Główny Klubu & Akademii Młodzieżowej GKS Strzegowo.",
	website_url: "https://www.bsstrzegowo.pl",
	phone: "+48 23 679 10 20",
	display_order: 1,
	is_active: true,
	created_at: new Date().toISOString(),
};

export const MOCK_PARTNERS_LIST: Sponsor[] = [
	{
		id: 999,
		name: "Bank Spółdzielczy w Strzegowie",
		category: "main",
		description: "Oficjalny Sponsor Główny Klubu & Akademii Młodzieżowej GKS Strzegowo.",
		website_url: "https://www.bsstrzegowo.pl",
		phone: "+48 23 679 10 20",
		display_order: 1,
		is_active: true,
		created_at: new Date().toISOString(),
	},
	{
		id: 998,
		name: "Urząd Gminy Strzegowo",
		category: "strategic",
		description: "Partner strategiczny rozwoju sportu, infrastruktury piłkarskiej i szkolenia młodzieży.",
		website_url: "https://strzegowo.pl",
		phone: "+48 23 679 40 04",
		display_order: 2,
		is_active: true,
		created_at: new Date().toISOString(),
	},
	{
		id: 997,
		name: "Nadleśnictwo Dwukoły",
		category: "strategic",
		description: "Lasy Państwowe – mecenas aktywności na świeżym powietrzu i turniejów młodzieży.",
		website_url: "https://dwukoly.olsztyn.lasy.gov.pl",
		display_order: 3,
		is_active: true,
		created_at: new Date().toISOString(),
	},
	{
		id: 996,
		name: "Zakład Usług Komunalnych Strzegowo",
		category: "partner",
		description: "Wieloletnie wsparcie techniczne, transportowe i logistyczne drużyn.",
		website_url: "https://strzegowo.pl",
		display_order: 4,
		is_active: true,
		created_at: new Date().toISOString(),
	},
	{
		id: 995,
		name: "Piekarnia & Cukiernia Regionalna",
		category: "partner",
		description: "Oficjalny partner żywieniowy i darczyńca rozgrywek ligowych akademii.",
		website_url: "https://gksstrzegowo.pl",
		display_order: 5,
		is_active: true,
		created_at: new Date().toISOString(),
	},
	{
		id: 994,
		name: "Klub 100 – Darczyńcy & Sympatycy",
		category: "partner",
		description: "Lokalni przedsiębiorcy i kibice prywatnie wspierający rozwój klubu.",
		website_url: "https://gksstrzegowo.pl",
		display_order: 6,
		is_active: true,
		created_at: new Date().toISOString(),
	},
];

export const selectFeaturedSponsor = (sponsors: Sponsor[]): Sponsor => {
	const activeSponsors = sponsors.filter((sponsor) => sponsor.is_active);

	return (
		activeSponsors.find((sponsor) => sponsor.category === "main") ||
		activeSponsors.find((sponsor) => sponsor.category === "strategic") ||
		activeSponsors[0] ||
		DEFAULT_FALLBACK_SPONSOR
	);
};

/**
 * Hook pobierający listę aktywnych sponsorów
 */
export function useSponsors() {
	const [sponsors, setSponsors] = useState<Sponsor[]>([]);
	const [loading, setLoading] = useState(true);

	const loadSponsors = useCallback(async () => {
		try {
			const { data, error } = await supabase
				.from("sponsors")
				.select(
					"id, name, category, description, logo_url, website_url, phone, display_order, is_active, created_at"
				)
				.eq("is_active", true)
				.order("display_order", { ascending: true });

			if (error) throw error;
			if (data && data.length > 0) {
				setSponsors(data);
			} else {
				setSponsors([DEFAULT_FALLBACK_SPONSOR]);
			}
		} catch (err) {
			console.error("Błąd ładowania sponsorów:", err);
			setSponsors([DEFAULT_FALLBACK_SPONSOR]);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void Promise.resolve().then(loadSponsors);
	}, [loadSponsors]);

	return { sponsors, loading, reload: loadSponsors };
}

export const handleOpenSponsorUrl = async (url?: string | null) => {
	if (!url) return;
	try {
		let formattedUrl = url.trim();
		if (!formattedUrl.startsWith("http://") && !formattedUrl.startsWith("https://")) {
			formattedUrl = `https://${formattedUrl}`;
		}
		const supported = await Linking.canOpenURL(formattedUrl);
		if (supported) {
			await Linking.openURL(formattedUrl);
		} else {
			Alert.alert("Błąd", "Nie można otworzyć tego adresu URL.");
		}
	} catch (e) {
		console.warn("Błąd otwierania URL:", e);
	}
};

export const handleContactClubSponsor = () => {
	Alert.alert(
		"Zostań Sponsorem GKS",
		"Skontaktuj się z zarządem klubu GKS Strzegowo, aby porozmawiać o pakietach sponsorskich i promocji Twojej firmy w aplikacji oraz na stadionie.\n\nE-mail: kontakt@gksstrzegowo.pl\nTel: +48 23 679 10 20",
		[
			{
				text: "Napisz E-mail",
				onPress: () => Linking.openURL("mailto:kontakt@gksstrzegowo.pl?subject=Wspolpraca Sponsorska GKS Strzegowo"),
			},
			{
				text: "Zadzwoń",
				onPress: () => Linking.openURL("tel:+48236791020"),
			},
			{ text: "Zamknij", style: "cancel" },
		]
	);
};

/**
 * 1. Prestiżowy Top Bar Sponsora Głównego (Sleek, minimalistyczny)
 */
export function MainSponsorTopBar({
	sponsors,
	onOpenModal,
}: {
	sponsors: Sponsor[];
	onOpenModal?: () => void;
}) {
	const mainSponsor = selectFeaturedSponsor(sponsors);

	return (
		<TouchableOpacity
			activeOpacity={0.8}
			onPress={() => {
				if (mainSponsor.website_url) {
					handleOpenSponsorUrl(mainSponsor.website_url);
				} else if (onOpenModal) {
					onOpenModal();
				}
			}}
			style={styles.topBarContainer}
		>
			<View style={styles.topBarBadge}>
				<MaterialCommunityIcons name="crown" size={12} color="#FFFFFF" />
				<Text style={styles.topBarBadgeText}>SPONSOR GŁÓWNY</Text>
			</View>
			<Text style={styles.topBarName} numberOfLines={1}>
				{mainSponsor.name}
			</Text>
			<MaterialCommunityIcons name="arrow-top-right" size={14} color="#D97706" style={{ marginLeft: 4 }} />
		</TouchableOpacity>
	);
}

/**
 * 2. Karta Sponsora wpleciona w strumień Newsów (In-Feed Card po 2. newsie)
 */
export function InFeedSponsorCard({
	sponsor,
	onOpenModal,
}: {
	sponsor?: Sponsor;
	onOpenModal?: () => void;
}) {
	const activeSponsor = sponsor || DEFAULT_FALLBACK_SPONSOR;
	const isMain = activeSponsor.category === "main";

	return (
		<TouchableOpacity
			activeOpacity={0.88}
			onPress={() => {
				if (activeSponsor.website_url) {
					handleOpenSponsorUrl(activeSponsor.website_url);
				} else if (onOpenModal) {
					onOpenModal();
				}
			}}
			style={styles.inFeedCard}
		>
			<LinearGradient
				colors={isMain ? ["#0F172A", "#1E293B"] : [COLORS.white, "#F8FAFC"]}
				start={{ x: 0, y: 0 }}
				end={{ x: 1, y: 1 }}
				style={styles.inFeedCardInner}
			>
				{/* Górny badge */}
				<View style={styles.inFeedHeaderRow}>
					<View style={[styles.inFeedBadge, isMain ? styles.inFeedBadgeGold : styles.inFeedBadgeBlue]}>
						<MaterialCommunityIcons
							name={isMain ? "crown" : "shield-star"}
							size={12}
							color={isMain ? "#FFFFFF" : COLORS.primary}
						/>
						<Text style={[styles.inFeedBadgeText, isMain ? { color: "#FFFFFF" } : { color: COLORS.primary }]}>
							{isMain ? "SPONSOR GŁÓWNY KLUBU" : "PARTNER STRATEGICZNY"}
						</Text>
					</View>
					<Text style={[styles.inFeedThanksLabel, isMain && { color: "#94A3B8" }]}>Wspierają GKS</Text>
				</View>

				{/* Zawartość logo + opis */}
				<View style={styles.inFeedContentRow}>
					{activeSponsor.logo_url ? (
						<Image source={{ uri: activeSponsor.logo_url }} style={styles.inFeedLogo} resizeMode="contain" />
					) : (
						<View style={[styles.inFeedLogoPlaceholder, isMain && { backgroundColor: "rgba(255,255,255,0.1)" }]}>
							<MaterialCommunityIcons
								name={isMain ? "bank" : "domain"}
								size={24}
								color={isMain ? "#FBBF24" : COLORS.primary}
							/>
						</View>
					)}

					<View style={styles.inFeedTextCol}>
						<Text style={[styles.inFeedName, isMain && { color: COLORS.white }]} numberOfLines={1}>
							{activeSponsor.name}
						</Text>
						<Text style={[styles.inFeedDesc, isMain && { color: "#CBD5E1" }]} numberOfLines={2}>
							{activeSponsor.description || "Oficjalny partner wspierający rozwój akademii i drużyn GKS Strzegowo."}
						</Text>
					</View>
				</View>

				{/* Przycisk akcji */}
				<View style={[styles.inFeedActionRow, isMain && { borderTopColor: "rgba(255,255,255,0.12)" }]}>
					<Text style={[styles.inFeedActionText, isMain && { color: "#FBBF24" }]}>
						{activeSponsor.website_url ? "Odwiedź stronę partnera" : "Więcej informacji"}
					</Text>
					<MaterialCommunityIcons
						name="arrow-right-circle"
						size={16}
						color={isMain ? "#FBBF24" : COLORS.primary}
					/>
				</View>
			</LinearGradient>
		</TouchableOpacity>
	);
}

/**
 * 3. Czysty, pionowy baner w stylu Flashscore (zamiast poziomego przewijania)
 */
export function PartnersFlashscoreBanner({
	sponsors,
	onOpenModal,
}: {
	sponsors: Sponsor[];
	onOpenModal: () => void;
}) {
	const count = sponsors && sponsors.length > 0 ? sponsors.length : 5;

	return (
		<TouchableOpacity
			activeOpacity={0.85}
			onPress={onOpenModal}
			style={styles.flashscoreBanner}
		>
			<View style={styles.flashscoreInner}>
				<View style={styles.flashscoreIconWrap}>
					<MaterialCommunityIcons name="shield-star" size={22} color="#D97706" />
				</View>
				<View style={{ flex: 1 }}>
					<View style={styles.flashscoreTopRow}>
						<Text style={styles.flashscoreOverline}>OFICJALNI PARTNERZY KLUBU</Text>
						<View style={styles.flashscoreCountBadge}>
							<Text style={styles.flashscoreCountText}>{count}</Text>
						</View>
					</View>
					<Text style={styles.flashscoreTitle} numberOfLines={1}>
						Zobacz sponsorów i darczyńców GKS
					</Text>
				</View>
				<View style={styles.flashscoreActionBtn}>
					<Text style={styles.flashscoreActionBtnText}>Wszyscy</Text>
					<MaterialCommunityIcons name="chevron-right" size={16} color={COLORS.primary} />
				</View>
			</View>
		</TouchableOpacity>
	);
}

/** Alias dla wstecznej kompatybilności */
export const PartnersHorizontalStrip = PartnersFlashscoreBanner;

/**
 * 4. Pełny Modal Sponsorów (Sleek, natywny Slide-Up Bottom Sheet z filtrami, pełną wizytówką i bezpośrednim kontaktem)
 */
export function SponsorsFullModal({
	visible,
	onDismiss,
	sponsors,
}: {
	visible: boolean;
	onDismiss: () => void;
	sponsors: Sponsor[];
}) {
	const [activeCategory, setActiveCategory] = useState<"all" | "main" | "strategic" | "partner">("all");
	const [isDropdownOpen, setIsDropdownOpen] = useState(false);

	const activeList = sponsors && sponsors.length > 1 ? sponsors : MOCK_PARTNERS_LIST;
	const mainSponsors = activeList.filter((s) => s.category === "main");
	const strategicSponsors = activeList.filter((s) => s.category === "strategic");
	const regularPartners = activeList.filter((s) => s.category === "partner");

	const showMain = activeCategory === "all" || activeCategory === "main";
	const showStrategic = activeCategory === "all" || activeCategory === "strategic";
	const showPartners = activeCategory === "all" || activeCategory === "partner";

	const handleCallClub = () => {
		Linking.openURL("tel:+48236791020").catch(() => {
			Alert.alert("Kontakt", "Zadzwoń do klubu: +48 23 679 10 20");
		});
	};

	const handleEmailClub = () => {
		Linking.openURL("mailto:kontakt@gksstrzegowo.pl?subject=Wspolpraca Sponsorska GKS Strzegowo").catch(() => {
			Alert.alert("Kontakt", "Napisz na: kontakt@gksstrzegowo.pl");
		});
	};

	return (
		<Modal
			visible={visible}
			animationType="slide"
			transparent={true}
			onRequestClose={onDismiss}
			statusBarTranslucent={true}
		>
			<View style={styles.modalOverlay}>
				<TouchableOpacity
					style={styles.modalBackdropTap}
					activeOpacity={1}
					onPress={onDismiss}
				/>
				<View style={styles.modalSheetContainer}>
					{/* Drag handle */}
					<View style={styles.modalHandleWrap}>
						<View style={styles.modalHandle} />
					</View>

					{/* Header */}
					<View style={styles.modalHeader}>
						<View style={styles.modalHeaderInfo}>
							<View style={styles.modalClubLogoWrap}>
								<Image
									source={require("../app/assets/logo_gks.png")}
									style={styles.modalClubLogo}
									resizeMode="contain"
								/>
							</View>
							<View style={{ flex: 1 }}>
								<View style={styles.modalHeaderBadgeRow}>
									<Text style={styles.modalHeaderBadge}>KLUB BIZNESU GKS STRZEGOWO</Text>
								</View>
								<Text style={styles.modalHeaderTitle}>Partnerzy i Sponsorzy</Text>
								<Text style={styles.modalHeaderSubtitle}>Razem budujemy sportową przyszłość</Text>
							</View>
						</View>
						<TouchableOpacity
							onPress={onDismiss}
							style={styles.modalCloseBtn}
							activeOpacity={0.7}
							hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
						>
							<MaterialCommunityIcons name="close" size={20} color={COLORS.textDark} />
						</TouchableOpacity>
					</View>

					{/* Pionowe menu wyboru kategorii (Dropdown Menu zamiast poziomego paska) */}
					<View style={styles.modalFilterDropdownContainer}>
						<TouchableOpacity
							activeOpacity={0.8}
							onPress={() => setIsDropdownOpen(!isDropdownOpen)}
							style={styles.modalDropdownTrigger}
						>
							<View style={styles.modalDropdownTriggerLeft}>
								<MaterialCommunityIcons
									name={
										activeCategory === "main"
											? "crown"
											: activeCategory === "strategic"
											? "shield-star"
											: activeCategory === "partner"
											? "handshake"
											: "view-grid-outline"
									}
									size={18}
									color={activeCategory === "main" ? "#D97706" : COLORS.primary}
								/>
								<Text style={styles.modalDropdownTriggerLabel}>Kategoria:</Text>
								<Text style={styles.modalDropdownTriggerValue} numberOfLines={1}>
									{activeCategory === "all" && `Wszyscy partnerzy (${activeList.length})`}
									{activeCategory === "main" && `Sponsor Główny (${mainSponsors.length})`}
									{activeCategory === "strategic" && `Partnerzy Strategiczni (${strategicSponsors.length})`}
									{activeCategory === "partner" && `Partnerzy & Darczyńcy (${regularPartners.length})`}
								</Text>
							</View>
							<MaterialCommunityIcons
								name={isDropdownOpen ? "chevron-up" : "chevron-down"}
								size={20}
								color={COLORS.textLight}
							/>
						</TouchableOpacity>

						{isDropdownOpen && (
							<View style={styles.modalDropdownMenu}>
								<TouchableOpacity
									activeOpacity={0.7}
									onPress={() => {
										setActiveCategory("all");
										setIsDropdownOpen(false);
									}}
									style={[styles.modalDropdownOption, activeCategory === "all" && styles.modalDropdownOptionActive]}
								>
									<View style={styles.modalDropdownOptionLeft}>
										<MaterialCommunityIcons name="view-grid-outline" size={17} color={activeCategory === "all" ? COLORS.primary : COLORS.textLight} />
										<Text style={[styles.modalDropdownOptionText, activeCategory === "all" && styles.modalDropdownOptionTextActive]}>
											Wszyscy partnerzy
										</Text>
									</View>
									<View style={[styles.modalDropdownCountBadge, activeCategory === "all" && styles.modalDropdownCountBadgeActive]}>
										<Text style={[styles.modalDropdownCountText, activeCategory === "all" && styles.modalDropdownCountTextActive]}>
											{activeList.length}
										</Text>
									</View>
								</TouchableOpacity>

								<TouchableOpacity
									activeOpacity={0.7}
									onPress={() => {
										setActiveCategory("main");
										setIsDropdownOpen(false);
									}}
									style={[styles.modalDropdownOption, activeCategory === "main" && styles.modalDropdownOptionActive]}
								>
									<View style={styles.modalDropdownOptionLeft}>
										<MaterialCommunityIcons name="crown" size={17} color={activeCategory === "main" ? "#D97706" : COLORS.textLight} />
										<Text style={[styles.modalDropdownOptionText, activeCategory === "main" && styles.modalDropdownOptionTextActive]}>
											Sponsor Główny
										</Text>
									</View>
									<View style={[styles.modalDropdownCountBadge, activeCategory === "main" && styles.modalDropdownCountBadgeActive]}>
										<Text style={[styles.modalDropdownCountText, activeCategory === "main" && styles.modalDropdownCountTextActive]}>
											{mainSponsors.length}
										</Text>
									</View>
								</TouchableOpacity>

								<TouchableOpacity
									activeOpacity={0.7}
									onPress={() => {
										setActiveCategory("strategic");
										setIsDropdownOpen(false);
									}}
									style={[styles.modalDropdownOption, activeCategory === "strategic" && styles.modalDropdownOptionActive]}
								>
									<View style={styles.modalDropdownOptionLeft}>
										<MaterialCommunityIcons name="shield-star" size={17} color={activeCategory === "strategic" ? COLORS.primary : COLORS.textLight} />
										<Text style={[styles.modalDropdownOptionText, activeCategory === "strategic" && styles.modalDropdownOptionTextActive]}>
											Partnerzy Strategiczni
										</Text>
									</View>
									<View style={[styles.modalDropdownCountBadge, activeCategory === "strategic" && styles.modalDropdownCountBadgeActive]}>
										<Text style={[styles.modalDropdownCountText, activeCategory === "strategic" && styles.modalDropdownCountTextActive]}>
											{strategicSponsors.length}
										</Text>
									</View>
								</TouchableOpacity>

								<TouchableOpacity
									activeOpacity={0.7}
									onPress={() => {
										setActiveCategory("partner");
										setIsDropdownOpen(false);
									}}
									style={[styles.modalDropdownOption, activeCategory === "partner" && styles.modalDropdownOptionActive, { borderBottomWidth: 0 }]}
								>
									<View style={styles.modalDropdownOptionLeft}>
										<MaterialCommunityIcons name="handshake" size={17} color={activeCategory === "partner" ? "#059669" : COLORS.textLight} />
										<Text style={[styles.modalDropdownOptionText, activeCategory === "partner" && styles.modalDropdownOptionTextActive]}>
											Partnerzy & Darczyńcy
										</Text>
									</View>
									<View style={[styles.modalDropdownCountBadge, activeCategory === "partner" && styles.modalDropdownCountBadgeActive]}>
										<Text style={[styles.modalDropdownCountText, activeCategory === "partner" && styles.modalDropdownCountTextActive]}>
											{regularPartners.length}
										</Text>
									</View>
								</TouchableOpacity>
							</View>
						)}
					</View>

					{/* Scrollable list */}
					<ScrollView
						style={{ flex: 1 }}
						showsVerticalScrollIndicator={false}
						contentContainerStyle={styles.modalScrollBody}
					>
						{/* GŁÓWNI SPONSORZY */}
						{showMain && mainSponsors.length > 0 && (
							<View style={styles.modalSectionWrap}>
								<View style={styles.modalSectionHeader}>
									<MaterialCommunityIcons name="crown" size={16} color="#D97706" />
									<Text style={styles.modalSectionTitle}>SPONSOR GŁÓWNY KLUBU</Text>
								</View>
								{mainSponsors.map((item) => (
									<View key={item.id} style={styles.modalMainCardNew}>
										<LinearGradient
											colors={["#0F172A", "#1E293B"]}
											start={{ x: 0, y: 0 }}
											end={{ x: 1, y: 1 }}
											style={styles.modalMainCardInner}
										>
											<View style={styles.modalMainBadgeRow}>
												<View style={styles.modalMainGoldBadge}>
													<MaterialCommunityIcons name="crown" size={12} color="#FFFFFF" />
													<Text style={styles.modalMainGoldBadgeText}>OFICJALNY SPONSOR GŁÓWNY</Text>
												</View>
												<MaterialCommunityIcons name="shield-check" size={18} color="#FBBF24" />
											</View>

											<Text style={styles.modalMainTitleText}>{item.name}</Text>
											{item.description ? (
												<Text style={styles.modalMainDescText}>{item.description}</Text>
											) : null}

											<View style={styles.modalMainButtonsRow}>
												{item.website_url ? (
													<TouchableOpacity
														activeOpacity={0.85}
														onPress={() => handleOpenSponsorUrl(item.website_url)}
														style={styles.modalMainWebBtn}
													>
														<MaterialCommunityIcons name="earth" size={15} color="#0F172A" />
														<Text style={styles.modalMainWebBtnText}>Odwiedź stronę WWW</Text>
														<MaterialCommunityIcons name="arrow-top-right" size={14} color="#0F172A" />
													</TouchableOpacity>
												) : null}

												{item.phone ? (
													<TouchableOpacity
														activeOpacity={0.85}
														onPress={() => Linking.openURL(`tel:${item.phone}`)}
														style={styles.modalMainCallBtn}
													>
														<MaterialCommunityIcons name="phone-outline" size={15} color="#FFFFFF" />
														<Text style={styles.modalMainCallBtnText}>Kontakt</Text>
													</TouchableOpacity>
												) : null}
											</View>
										</LinearGradient>
									</View>
								))}
							</View>
						)}

						{/* STRATEGICZNI PARTNERZY */}
						{showStrategic && strategicSponsors.length > 0 && (
							<View style={styles.modalSectionWrap}>
								<View style={styles.modalSectionHeader}>
									<MaterialCommunityIcons name="shield-star" size={16} color={COLORS.primary} />
									<Text style={styles.modalSectionTitle}>PARTNERZY STRATEGICZNI</Text>
								</View>
								{strategicSponsors.map((item) => (
									<TouchableOpacity
										key={item.id}
										activeOpacity={0.85}
										onPress={() => {
											if (item.website_url) handleOpenSponsorUrl(item.website_url);
											else if (item.phone) Linking.openURL(`tel:${item.phone}`);
										}}
										style={styles.modalStrategicCardNew}
									>
										<View style={styles.modalStrategicIconWrap}>
											<MaterialCommunityIcons name="shield-star" size={22} color={COLORS.primary} />
										</View>
										<View style={{ flex: 1 }}>
											<View style={styles.modalStrategicHeaderRow}>
												<Text style={styles.modalStrategicBadge}>PARTNER STRATEGICZNY</Text>
											</View>
											<Text style={styles.modalStrategicName}>{item.name}</Text>
											{item.description ? (
												<Text style={styles.modalStrategicDesc} numberOfLines={2}>
													{item.description}
												</Text>
											) : null}
										</View>
										<View style={styles.modalStrategicActionBtn}>
											<MaterialCommunityIcons name="chevron-right" size={20} color={COLORS.primary} />
										</View>
									</TouchableOpacity>
								))}
							</View>
						)}

						{/* PARTNERZY I DARCZYŃCY */}
						{showPartners && regularPartners.length > 0 && (
							<View style={styles.modalSectionWrap}>
								<View style={styles.modalSectionHeader}>
									<MaterialCommunityIcons name="handshake" size={16} color="#059669" />
									<Text style={styles.modalSectionTitle}>PARTNERZY I DARCZYŃCY KLUBU</Text>
								</View>
								<View style={styles.modalPartnersGrid}>
									{regularPartners.map((item) => (
										<TouchableOpacity
											key={item.id}
											activeOpacity={0.8}
											onPress={() => {
												if (item.website_url) handleOpenSponsorUrl(item.website_url);
												else if (item.phone) Linking.openURL(`tel:${item.phone}`);
											}}
											style={styles.modalPartnerCardItem}
										>
											<View style={styles.modalPartnerCardTop}>
												<View style={styles.modalPartnerCardIconWrap}>
													<MaterialCommunityIcons name="handshake-outline" size={16} color="#059669" />
												</View>
												<MaterialCommunityIcons name="arrow-top-right" size={14} color={COLORS.textLight} />
											</View>
											<Text style={styles.modalPartnerCardName} numberOfLines={2}>{item.name}</Text>
											{item.description ? (
												<Text style={styles.modalPartnerCardDesc} numberOfLines={2}>{item.description}</Text>
											) : null}
										</TouchableOpacity>
									))}
								</View>
							</View>
						)}

						{/* PRESTIŻOWY BANER CTA - ZOSTAŃ SPONSOREM */}
						<View style={styles.modalCtaBannerWrap}>
							<LinearGradient
								colors={[COLORS.primaryDark, COLORS.primary]}
								start={{ x: 0, y: 0 }}
								end={{ x: 1, y: 1 }}
								style={styles.modalCtaBannerInner}
							>
								<View style={styles.modalCtaIconCircle}>
									<MaterialCommunityIcons name="handshake" size={24} color="#FBBF24" />
								</View>
								<Text style={styles.modalCtaBannerTitle}>Dołącz do grona Sponsorów GKS</Text>
								<Text style={styles.modalCtaBannerDesc}>
									Promuj swoją markę na meczach, w aplikacji i mediach społecznościowych. Wesprzyj rozwój sportowy dzieci oraz młodzieży w Strzegowie!
								</Text>
								<View style={styles.modalCtaActionButtonsRow}>
									<TouchableOpacity
										activeOpacity={0.85}
										onPress={handleCallClub}
										style={styles.modalCtaCallBtn}
									>
										<MaterialCommunityIcons name="phone" size={16} color={COLORS.primaryDark} />
										<Text style={styles.modalCtaCallBtnText}>Zadzwoń</Text>
									</TouchableOpacity>
									<TouchableOpacity
										activeOpacity={0.85}
										onPress={handleEmailClub}
										style={styles.modalCtaMailBtn}
									>
										<MaterialCommunityIcons name="email-outline" size={16} color={COLORS.white} />
										<Text style={styles.modalCtaMailBtnText}>Napisz e-mail</Text>
									</TouchableOpacity>
								</View>
							</LinearGradient>
						</View>
					</ScrollView>
				</View>
			</View>
		</Modal>
	);
}

/**
 * 5. Domyślny eksport dla zachowania kompatybilności
 */
export default function SponsorsSection({ compact = false }: { compact?: boolean }) {
	const { sponsors } = useSponsors();
	const [modalVisible, setModalVisible] = useState(false);

	if (!sponsors || sponsors.length === 0) return null;

	return (
		<View style={{ marginVertical: 12 }}>
			<PartnersFlashscoreBanner sponsors={sponsors} onOpenModal={() => setModalVisible(true)} />
			<SponsorsFullModal visible={modalVisible} onDismiss={() => setModalVisible(false)} sponsors={sponsors} />
		</View>
	);
}

const styles = StyleSheet.create({
	/* Top Bar */
	topBarContainer: {
		flexDirection: "row",
		alignItems: "center",
		backgroundColor: "#F8FAFC",
		borderBottomWidth: 1,
		borderBottomColor: "#E2E8F0",
		paddingHorizontal: 16,
		paddingVertical: 7,
	},
	topBarBadge: {
		flexDirection: "row",
		alignItems: "center",
		backgroundColor: "#D97706",
		paddingHorizontal: 7,
		paddingVertical: 2,
		borderRadius: 4,
		marginRight: 8,
		gap: 4,
	},
	topBarBadgeText: {
		color: "#FFFFFF",
		fontSize: 10,
		fontFamily: FONTS.bold,
		letterSpacing: 0.6,
	},
	topBarName: {
		flex: 1,
		fontSize: 12,
		fontFamily: FONTS.semiBold,
		color: COLORS.textDark,
	},

	/* In-Feed Card */
	inFeedCard: {
		marginBottom: 12,
		borderRadius: 14,
		overflow: "hidden",
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.06,
		shadowRadius: 6,
		elevation: 2,
		borderWidth: 1,
		borderColor: "#E2E8F0",
	},
	inFeedCardInner: {
		padding: 14,
	},
	inFeedHeaderRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginBottom: 10,
	},
	inFeedBadge: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 6,
		gap: 4,
	},
	inFeedBadgeGold: {
		backgroundColor: "#D97706",
	},
	inFeedBadgeBlue: {
		backgroundColor: "#EFF6FF",
	},
	inFeedBadgeText: {
		fontSize: 10,
		fontFamily: FONTS.bold,
		letterSpacing: 0.5,
	},
	inFeedThanksLabel: {
		fontSize: 11,
		fontFamily: FONTS.medium,
		color: COLORS.textLight,
	},
	inFeedContentRow: {
		flexDirection: "row",
		alignItems: "center",
		marginBottom: 12,
	},
	inFeedLogo: {
		width: 48,
		height: 48,
		borderRadius: 10,
		backgroundColor: COLORS.white,
		marginRight: 12,
	},
	inFeedLogoPlaceholder: {
		width: 48,
		height: 48,
		borderRadius: 10,
		backgroundColor: "#EFF6FF",
		justifyContent: "center",
		alignItems: "center",
		marginRight: 12,
	},
	inFeedTextCol: {
		flex: 1,
	},
	inFeedName: {
		fontSize: 15,
		fontFamily: FONTS.bold,
		color: COLORS.textDark,
		marginBottom: 3,
	},
	inFeedDesc: {
		fontSize: 12,
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		lineHeight: 16,
	},
	inFeedActionRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "flex-end",
		paddingTop: 8,
		borderTopWidth: 1,
		borderTopColor: "#F1F5F9",
		gap: 6,
	},
	inFeedActionText: {
		fontSize: 12,
		fontFamily: FONTS.semiBold,
		color: COLORS.primary,
	},

	/* Flashscore-style Vertical Banner */
	flashscoreBanner: {
		backgroundColor: COLORS.white,
		borderRadius: 14,
		borderWidth: 1,
		borderColor: "#E2E8F0",
		padding: 12,
		marginBottom: 14,
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 1 },
		shadowOpacity: 0.04,
		shadowRadius: 3,
		elevation: 1,
	},
	flashscoreInner: {
		flexDirection: "row",
		alignItems: "center",
	},
	flashscoreIconWrap: {
		width: 38,
		height: 38,
		borderRadius: 10,
		backgroundColor: "#FEF3C7",
		justifyContent: "center",
		alignItems: "center",
		marginRight: 10,
	},
	flashscoreTopRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginBottom: 2,
	},
	flashscoreOverline: {
		fontSize: 10.5,
		fontFamily: FONTS.bold,
		color: "#D97706",
		letterSpacing: 0.6,
	},
	flashscoreCountBadge: {
		backgroundColor: "#F1F5F9",
		paddingHorizontal: 6,
		paddingVertical: 1,
		borderRadius: 10,
	},
	flashscoreCountText: {
		fontSize: 10,
		fontFamily: FONTS.bold,
		color: COLORS.textLight,
	},
	flashscoreTitle: {
		fontSize: 13,
		fontFamily: FONTS.semiBold,
		color: COLORS.textDark,
	},
	flashscoreActionBtn: {
		flexDirection: "row",
		alignItems: "center",
		backgroundColor: "#EFF6FF",
		paddingHorizontal: 8,
		paddingVertical: 5,
		borderRadius: 8,
		marginLeft: 8,
	},
	flashscoreActionBtnText: {
		fontSize: 11,
		fontFamily: FONTS.bold,
		color: COLORS.primary,
	},

	/* Modern Bottom Sheet Modal Styles */
	modalOverlay: {
		flex: 1,
		backgroundColor: "rgba(15, 23, 42, 0.65)",
		justifyContent: "flex-end",
	},
	modalBackdropTap: {
		flex: 1,
	},
	modalSheetContainer: {
		backgroundColor: "#F8FAFC",
		borderTopLeftRadius: 28,
		borderTopRightRadius: 28,
		height: "88%",
		overflow: "hidden",
		shadowColor: "#000",
		shadowOffset: { width: 0, height: -6 },
		shadowOpacity: 0.15,
		shadowRadius: 16,
		elevation: 10,
	},
	modalHandleWrap: {
		alignItems: "center",
		paddingTop: 10,
		paddingBottom: 4,
		backgroundColor: COLORS.white,
	},
	modalHandle: {
		width: 44,
		height: 5,
		borderRadius: 3,
		backgroundColor: "#CBD5E1",
	},
	modalHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingTop: 8,
		paddingBottom: 12,
		borderBottomWidth: 1,
		borderBottomColor: "#E2E8F0",
		backgroundColor: COLORS.white,
	},
	modalHeaderInfo: {
		flexDirection: "row",
		alignItems: "center",
		flex: 1,
		gap: 12,
	},
	modalClubLogoWrap: {
		width: 46,
		height: 46,
		borderRadius: 14,
		backgroundColor: "#FFFFFF",
		borderWidth: 1,
		borderColor: "#E2E8F0",
		alignItems: "center",
		justifyContent: "center",
		padding: 3,
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 1 },
		shadowOpacity: 0.06,
		shadowRadius: 3,
		elevation: 1,
	},
	modalClubLogo: {
		width: 38,
		height: 38,
	},
	modalHeaderBadgeRow: {
		flexDirection: "row",
		marginBottom: 2,
	},
	modalHeaderBadge: {
		fontSize: 10,
		fontFamily: FONTS.bold,
		color: "#D97706",
		letterSpacing: 0.8,
	},
	modalHeaderTitle: {
		fontSize: 16,
		fontFamily: FONTS.bold,
		color: COLORS.textDark,
	},
	modalHeaderSubtitle: {
		fontSize: 11.5,
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		marginTop: 1,
	},
	modalCloseBtn: {
		width: 34,
		height: 34,
		borderRadius: 17,
		backgroundColor: "#F1F5F9",
		alignItems: "center",
		justifyContent: "center",
		marginLeft: 8,
	},
	/* Dropdown filter styles */
	modalFilterDropdownContainer: {
		backgroundColor: COLORS.white,
		borderBottomWidth: 1,
		borderBottomColor: "#E2E8F0",
		paddingHorizontal: 16,
		paddingVertical: 10,
		zIndex: 50,
	},
	modalDropdownTrigger: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		backgroundColor: "#F1F5F9",
		borderWidth: 1,
		borderColor: "#E2E8F0",
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingVertical: 10,
	},
	modalDropdownTriggerLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		flex: 1,
	},
	modalDropdownTriggerLabel: {
		fontSize: 12,
		fontFamily: FONTS.medium,
		color: COLORS.textLight,
	},
	modalDropdownTriggerValue: {
		fontSize: 13,
		fontFamily: FONTS.bold,
		color: COLORS.textDark,
		flex: 1,
	},
	modalDropdownMenu: {
		marginTop: 8,
		backgroundColor: COLORS.white,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: "#E2E8F0",
		overflow: "hidden",
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.08,
		shadowRadius: 8,
		elevation: 4,
	},
	modalDropdownOption: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 11,
		borderBottomWidth: 1,
		borderBottomColor: "#F1F5F9",
	},
	modalDropdownOptionActive: {
		backgroundColor: "#EFF6FF",
	},
	modalDropdownOptionLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	modalDropdownOptionText: {
		fontSize: 13,
		fontFamily: FONTS.medium,
		color: COLORS.textDark,
	},
	modalDropdownOptionTextActive: {
		fontFamily: FONTS.bold,
		color: COLORS.primary,
	},
	modalDropdownCountBadge: {
		backgroundColor: "#F1F5F9",
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 10,
	},
	modalDropdownCountBadgeActive: {
		backgroundColor: "#DBEAFE",
	},
	modalDropdownCountText: {
		fontSize: 11,
		fontFamily: FONTS.bold,
		color: COLORS.textLight,
	},
	modalDropdownCountTextActive: {
		color: COLORS.primary,
	},
	modalScrollBody: {
		padding: 16,
		paddingBottom: 40,
	},
	modalSectionWrap: {
		marginBottom: 20,
	},
	modalSectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginBottom: 10,
	},
	modalSectionTitle: {
		fontSize: 11.5,
		fontFamily: FONTS.bold,
		color: COLORS.textLight,
		letterSpacing: 0.8,
	},
	modalMainCardNew: {
		borderRadius: 16,
		overflow: "hidden",
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 3 },
		shadowOpacity: 0.1,
		shadowRadius: 8,
		elevation: 3,
		marginBottom: 10,
	},
	modalMainCardInner: {
		padding: 16,
		borderRadius: 16,
		borderWidth: 1,
		borderColor: "rgba(245, 158, 11, 0.25)",
	},
	modalMainBadgeRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 10,
	},
	modalMainGoldBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		backgroundColor: "#D97706",
		paddingHorizontal: 9,
		paddingVertical: 4,
		borderRadius: 10,
	},
	modalMainGoldBadgeText: {
		color: "#FFFFFF",
		fontSize: 10.5,
		fontFamily: FONTS.bold,
		letterSpacing: 0.6,
	},
	modalMainTitleText: {
		color: "#FFFFFF",
		fontSize: 18,
		fontFamily: FONTS.bold,
		marginBottom: 6,
	},
	modalMainDescText: {
		color: "#CBD5E1",
		fontSize: 13,
		fontFamily: FONTS.regular,
		lineHeight: 18,
		marginBottom: 14,
	},
	modalMainButtonsRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	modalMainWebBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		backgroundColor: "#FBBF24",
		paddingVertical: 10,
		paddingHorizontal: 14,
		borderRadius: 10,
	},
	modalMainWebBtnText: {
		color: "#0F172A",
		fontSize: 12.5,
		fontFamily: FONTS.bold,
	},
	modalMainCallBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		backgroundColor: "rgba(255, 255, 255, 0.15)",
		borderWidth: 1,
		borderColor: "rgba(255, 255, 255, 0.25)",
		paddingVertical: 10,
		paddingHorizontal: 14,
		borderRadius: 10,
	},
	modalMainCallBtnText: {
		color: "#FFFFFF",
		fontSize: 12.5,
		fontFamily: FONTS.bold,
	},
	modalStrategicCardNew: {
		flexDirection: "row",
		alignItems: "center",
		backgroundColor: COLORS.white,
		padding: 13,
		borderRadius: 14,
		borderWidth: 1,
		borderColor: "#E2E8F0",
		borderLeftWidth: 4,
		borderLeftColor: COLORS.primary,
		marginBottom: 10,
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 1 },
		shadowOpacity: 0.04,
		shadowRadius: 4,
		elevation: 1,
	},
	modalStrategicIconWrap: {
		width: 42,
		height: 42,
		borderRadius: 10,
		backgroundColor: "#EFF6FF",
		alignItems: "center",
		justifyContent: "center",
		marginRight: 12,
	},
	modalStrategicHeaderRow: {
		flexDirection: "row",
		marginBottom: 2,
	},
	modalStrategicBadge: {
		fontSize: 10,
		fontFamily: FONTS.bold,
		color: COLORS.primary,
		letterSpacing: 0.5,
	},
	modalStrategicName: {
		fontSize: 14.5,
		fontFamily: FONTS.bold,
		color: COLORS.textDark,
		marginBottom: 2,
	},
	modalStrategicDesc: {
		fontSize: 12,
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		lineHeight: 16,
	},
	modalStrategicActionBtn: {
		width: 32,
		height: 32,
		borderRadius: 16,
		backgroundColor: "#F1F5F9",
		alignItems: "center",
		justifyContent: "center",
		marginLeft: 8,
	},
	modalPartnersGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 10,
	},
	modalPartnerCardItem: {
		width: "48%",
		backgroundColor: COLORS.white,
		borderRadius: 12,
		padding: 12,
		borderWidth: 1,
		borderColor: "#E2E8F0",
		borderTopWidth: 3,
		borderTopColor: "#059669",
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 1 },
		shadowOpacity: 0.03,
		shadowRadius: 3,
		elevation: 1,
	},
	modalPartnerCardTop: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginBottom: 6,
	},
	modalPartnerCardIconWrap: {
		width: 28,
		height: 28,
		borderRadius: 7,
		backgroundColor: "#ECFDF5",
		alignItems: "center",
		justifyContent: "center",
	},
	modalPartnerCardName: {
		fontSize: 13,
		fontFamily: FONTS.bold,
		color: COLORS.textDark,
		marginBottom: 4,
	},
	modalPartnerCardDesc: {
		fontSize: 11,
		fontFamily: FONTS.regular,
		color: COLORS.textLight,
		lineHeight: 14,
	},
	modalCtaBannerWrap: {
		marginTop: 8,
		marginBottom: 10,
		borderRadius: 18,
		overflow: "hidden",
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.12,
		shadowRadius: 10,
		elevation: 4,
	},
	modalCtaBannerInner: {
		padding: 20,
		alignItems: "center",
	},
	modalCtaIconCircle: {
		width: 48,
		height: 48,
		borderRadius: 24,
		backgroundColor: "rgba(255, 255, 255, 0.18)",
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 12,
		borderWidth: 1,
		borderColor: "rgba(255, 255, 255, 0.3)",
	},
	modalCtaBannerTitle: {
		fontSize: 17,
		fontFamily: FONTS.bold,
		color: COLORS.white,
		textAlign: "center",
		marginBottom: 6,
	},
	modalCtaBannerDesc: {
		fontSize: 12.5,
		fontFamily: FONTS.regular,
		color: "#E2E8F0",
		textAlign: "center",
		lineHeight: 17,
		marginBottom: 16,
		paddingHorizontal: 8,
	},
	modalCtaActionButtonsRow: {
		flexDirection: "row",
		gap: 10,
		width: "100%",
	},
	modalCtaCallBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 7,
		backgroundColor: "#FBBF24",
		paddingVertical: 12,
		borderRadius: 12,
	},
	modalCtaCallBtnText: {
		fontSize: 13,
		fontFamily: FONTS.bold,
		color: COLORS.primaryDark,
	},
	modalCtaMailBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 7,
		backgroundColor: "rgba(255, 255, 255, 0.2)",
		borderWidth: 1,
		borderColor: "rgba(255, 255, 255, 0.35)",
		paddingVertical: 12,
		borderRadius: 12,
	},
	modalCtaMailBtnText: {
		fontSize: 13,
		fontFamily: FONTS.bold,
		color: COLORS.white,
	},
});
