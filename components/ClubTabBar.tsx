import React, { ComponentProps, useEffect, useState } from "react";
import type { Tabs } from "expo-router";

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  Animated,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { COLORS } from "../css/colors";

type IconName = ComponentProps<typeof Ionicons>["name"];
type BottomTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

type TabDefinition = {
  label: string;
  activeIcon: IconName;
  inactiveIcon: IconName;
};

const TAB_CONFIG: Record<string, TabDefinition> = {
  news: {
    label: "Aktualności",
    activeIcon: "newspaper",
    inactiveIcon: "newspaper-outline",
  },
  training: {
    label: "Terminarz",
    activeIcon: "calendar",
    inactiveIcon: "calendar-outline",
  },
  academy: {
    label: "O akademii",
    activeIcon: "information-circle",
    inactiveIcon: "information-circle-outline",
  },
  chat: {
    label: "Czat",
    activeIcon: "chatbubbles",
    inactiveIcon: "chatbubbles-outline",
  },
  profile: {
    label: "Profil",
    activeIcon: "person",
    inactiveIcon: "person-outline",
  },
};

type TabButtonProps = {
  label: string;
  activeIcon: IconName;
  inactiveIcon: IconName;
  focused: boolean;
  badge?: string;
  onPress: () => void;
  onLongPress: () => void;
};

function TabButton({
  label,
  activeIcon,
  inactiveIcon,
  focused,
  badge,
  onPress,
  onLongPress,
}: TabButtonProps) {
  const [anim] = useState(
    () => new Animated.Value(focused ? 1 : 0),
  );

  useEffect(() => {
    Animated.spring(anim, {
      toValue: focused ? 1 : 0,
      useNativeDriver: true,
      friction: 7,
      tension: 120,
    }).start();
  }, [anim, focused]);

  const iconScale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.1],
  });

  const iconTranslateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -1],
  });

  const iconOpacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.72, 1],
  });

  const labelOpacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 1],
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      hitSlop={5}
      style={styles.tabButton}
    >
      <Animated.View
        style={[
          styles.iconWrapper,
          {
            opacity: iconOpacity,
            transform: [{ translateY: iconTranslateY }, { scale: iconScale }],
          },
        ]}
      >
        <Ionicons
          name={focused ? activeIcon : inactiveIcon}
          size={23}
          color={focused ? COLORS.primary : "#64748b"}
        />

        {badge ? (
          <View style={styles.badge}>
            <Animated.Text style={styles.badgeText}>
              {badge}
            </Animated.Text>
          </View>
        ) : null}
      </Animated.View>

      <Animated.Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.label,
          focused && styles.focusedLabel,
          {
            opacity: labelOpacity,
            transform: [{ translateY: iconTranslateY }],
          },
        ]}
      >
        {label}
      </Animated.Text>
    </Pressable>
  );
}

export function ClubTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  const [barWidth, setBarWidth] = useState(0);
  const [indicatorX] = useState(() => new Animated.Value(0));

  const visibleRoutes = state.routes.filter((route) => {
    const config = TAB_CONFIG[route.name];
    if (!config) return false;

    const options = (descriptors[route.key]?.options ?? {}) as any;
    if (options.href === null) {
      return false;
    }
    if (typeof options.tabBarButton === "function") {
      try {
        const button = options.tabBarButton();
        if (button === null) {
          return false;
        }
      } catch {
        // Ignore errors
      }
    }
    return true;
  });

  const currentRouteKey = state.routes[state.index]?.key;

  const activeIndex = Math.max(
    0,
    visibleRoutes.findIndex(
      (route) => route.key === currentRouteKey,
    ),
  );

  const itemWidth =
    visibleRoutes.length > 0
      ? barWidth / visibleRoutes.length
      : 0;

  useEffect(() => {
    if (itemWidth === 0) {
      return;
    }

    Animated.spring(indicatorX, {
      toValue: activeIndex * itemWidth,
      useNativeDriver: true,
      friction: 8,
      tension: 100,
    }).start();
  }, [activeIndex, indicatorX, itemWidth]);

  const handleLayout = (event: LayoutChangeEvent) => {
    setBarWidth(event.nativeEvent.layout.width);
  };

  const currentRoute = state.routes[state.index];
  const currentOptions = descriptors[currentRoute?.key]?.options ?? {};
  if ((currentOptions.tabBarStyle as any)?.display === "none") {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.safeAreaContainer,
        {
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      <View style={styles.outerShadow}>
        <View style={styles.tabBar}>
          <View style={styles.tabsRow} onLayout={handleLayout}>
            {itemWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.activeIndicator,
                  {
                    width: Math.max(itemWidth - 5, 0),
                    transform: [{ translateX: indicatorX }],
                  },
                ]}
              />
            ) : null}

            {visibleRoutes.map((route) => {
              const routeIndex = state.routes.findIndex(
                (item) => item.key === route.key,
              );

              const focused = state.index === routeIndex;
              const config = TAB_CONFIG[route.name];
              const options =
                descriptors[route.key]?.options ?? {};

              const badgeValue = options.tabBarBadge;

              const badge =
                typeof badgeValue === "number" ||
                typeof badgeValue === "string"
                  ? String(badgeValue)
                  : undefined;

              const onPress = () => {
                const event = emitter.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });

                if (!focused && !event.defaultPrevented) {
                  void Haptics.impactAsync(
                    Haptics.ImpactFeedbackStyle.Light,
                  );

                  navigateToTab(route.key);
                }
              };

              const onLongPress = () => {
                emitter.emit({
                  type: "tabLongPress",
                  target: route.key,
                });
              };

              return (
                <TabButton
                  key={route.key}
                  label={
                    typeof options.title === "string"
                      ? options.title
                      : config.label
                  }
                  activeIcon={config.activeIcon}
                  inactiveIcon={config.inactiveIcon}
                  focused={focused}
                  badge={badge}
                  onPress={onPress}
                  onLongPress={onLongPress}
                />
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeAreaContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "transparent",
    paddingTop: 0,
    zIndex: 100,
  },

  outerShadow: {
    marginHorizontal: 16,
    borderRadius: 34,

    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: Platform.OS === "ios" ? 0.16 : 0,
    shadowRadius: 10,

    elevation: 8,
  },

  tabBar: {
    height: 64,
    padding: 3,

    borderRadius: 34,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.9)",

    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },

  tabsRow: {
    flex: 1,
    flexDirection: "row",
    position: "relative",
  },

  activeIndicator: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 2.5,

    borderRadius: 30,

    backgroundColor: "#EFF6FF",

    borderWidth: 1,
    borderColor: "#DBEAFE",
  },

  tabButton: {
    flex: 1,
    zIndex: 2,

    alignItems: "center",
    justifyContent: "center",

    paddingHorizontal: 2,
    gap: 2,
  },

  iconWrapper: {
    height: 27,
    minWidth: 30,

    alignItems: "center",
    justifyContent: "center",
  },

  label: {
    maxWidth: "100%",

    color: "#64748b",
    fontSize: 9.5,
    lineHeight: 12,
    fontWeight: "600",
    letterSpacing: -0.2,
  },

  focusedLabel: {
    color: COLORS.primary,
    fontWeight: "700",
  },

  badge: {
    position: "absolute",
    top: -5,
    right: -8,

    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,

    borderRadius: 9,
    borderWidth: 2,
    borderColor: "#F9FAFB",

    backgroundColor: COLORS.primary,

    alignItems: "center",
    justifyContent: "center",
  },

  badgeText: {
    color: COLORS.white,
    fontSize: 9,
    lineHeight: 11,
    fontWeight: "800",
  },
});
