import React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";

import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";

const SECTIONS = [
  {
    icon: "chart-line-variant",
    title: "Systematyczny rozwój",
    description:
      "Przemyślany proces treningowy wspiera rozwój umiejętności, kondycji i nawyków potrzebnych do regularnej aktywności.",
  },
  {
    icon: "soccer",
    title: "Trening odpowiedni do wieku",
    description:
      "Zajęcia powinny być dostosowane do etapu rozwoju, możliwości oraz potrzeb konkretnej grupy wiekowej.",
  },
  {
    icon: "message-text-outline",
    title: "Łatwa komunikacja",
    description:
      "Wspólne informacje dla trenerów, zawodników i rodziców pomagają lepiej organizować treningi i rozwój.",
  },
  {
    icon: "shield-check-outline",
    title: "Bezpieczeństwo przede wszystkim",
    description:
      "Szanujemy zasady bezpiecznej aktywności, zdrowej rywalizacji i odpowiedzialnego zachowania na zajęciach.",
  },
] as const;

export default function AcademyScreen() {
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={[COLORS.primaryDark, COLORS.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroIcon}>
          <MaterialCommunityIcons
            name="school-outline"
            size={34}
            color={COLORS.primaryDark}
          />
        </View>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          Akademia, która wspiera rozwój
        </Text>
        <Text style={styles.heroText}>
          Sport, regularność i dobra komunikacja tworzą przestrzeń,
          w której młodzi zawodnicy mogą rozwijać się we własnym tempie.
        </Text>
      </LinearGradient>

      <View style={styles.sections}>
        {SECTIONS.map((section) => (
          <View key={section.title} style={styles.infoCard}>
            <View style={styles.iconContainer}>
              <MaterialCommunityIcons
                name={section.icon}
                size={24}
                color={COLORS.primary}
              />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoTitle}>{section.title}</Text>
              <Text style={styles.infoText}>{section.description}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.startCard}>
        <Text accessibilityRole="header" style={styles.startTitle}>
          Jak zacząć?
        </Text>
        <Text style={styles.startText}>
          Utwórz konto, uzupełnij podstawowe informacje i wybierz
          rozwiązanie dostępne w Twojej akademii. Szczegóły dotyczące
          zapisów, grup, lokalizacji i opłat są potwierdzane przez klub.
        </Text>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Zarejestruj się w akademii"
            onPress={() => router.push("/auth/register")}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <MaterialCommunityIcons
              name="account-plus-outline"
              size={19}
              color={COLORS.white}
            />
            <Text style={styles.primaryButtonText}>Zarejestruj się</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Zaloguj się do aplikacji"
            onPress={() => router.push("/auth/login")}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <MaterialCommunityIcons
              name="login"
              size={19}
              color={COLORS.primary}
            />
            <Text style={styles.secondaryButtonText}>Zaloguj się</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 130,
    gap: 16,
  },
  hero: {
    alignItems: "center",
    borderRadius: 24,
    overflow: "hidden",
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  heroIcon: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 32,
    backgroundColor: COLORS.white,
    marginBottom: 16,
  },
  heroTitle: {
    color: COLORS.white,
    fontFamily: FONTS.extraBold,
    fontSize: 23,
    lineHeight: 29,
    textAlign: "center",
  },
  heroText: {
    color: "rgba(255,255,255,0.84)",
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 10,
    maxWidth: 420,
    textAlign: "center",
  },
  sections: {
    gap: 10,
  },
  infoCard: {
    flexDirection: "row",
    gap: 13,
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  iconContainer: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryLight,
    borderRadius: 14,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    color: COLORS.textDark,
    fontFamily: FONTS.bold,
    fontSize: 16,
    lineHeight: 21,
    marginBottom: 4,
  },
  infoText: {
    color: COLORS.textLight,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  startCard: {
    backgroundColor: COLORS.primaryLight,
    borderColor: "#bfdbfe",
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  startTitle: {
    color: COLORS.textDark,
    fontFamily: FONTS.extraBold,
    fontSize: 19,
  },
  startText: {
    color: COLORS.textLight,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
  actions: {
    gap: 10,
    marginTop: 18,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: COLORS.primary,
    borderRadius: 13,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  secondaryButton: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.primary,
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 18,
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  buttonPressed: {
    opacity: 0.76,
    transform: [{ scale: 0.99 }],
  },
});
