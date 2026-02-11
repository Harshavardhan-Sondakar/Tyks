import React from "react";
import { View, StyleSheet, Pressable, Image } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { Event } from "@/types";

interface EventCardProps {
  event: Event;
  onPress: () => void;
  variant?: "default" | "featured" | "compact";
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const EVENT_GRADIENTS: Record<string, [string, string]> = {
  music: ["#667eea", "#764ba2"],
  tech: ["#11998e", "#38ef7d"],
  festival: ["#ee0979", "#ff6a00"],
  sports: ["#1e3c72", "#2a5298"],
  conference: ["#373B44", "#4286f4"],
  default: ["#232526", "#414345"],
};

function getEventGradient(title: string): [string, string] {
  const lowerTitle = title.toLowerCase();
  if (lowerTitle.includes("music") || lowerTitle.includes("concert")) return EVENT_GRADIENTS.music;
  if (lowerTitle.includes("tech") || lowerTitle.includes("fest")) return EVENT_GRADIENTS.tech;
  if (lowerTitle.includes("festival")) return EVENT_GRADIENTS.festival;
  if (lowerTitle.includes("sport") || lowerTitle.includes("match")) return EVENT_GRADIENTS.sports;
  if (lowerTitle.includes("conference") || lowerTitle.includes("summit")) return EVENT_GRADIENTS.conference;
  return EVENT_GRADIENTS.default;
}

export function EventCard({ event, onPress, variant = "default" }: EventCardProps) {
  const { theme, isDark } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98, { damping: 15 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15 });
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const day = date.getDate();
    const month = date.toLocaleDateString("en-US", { month: "short" });
    const weekday = date.toLocaleDateString("en-US", { weekday: "short" });
    return { day, month, weekday };
  };

  const { day, month, weekday } = formatDate(event.date);
  const availableTickets = event.totalTickets - event.soldTickets;
  const isSoldOut = availableTickets <= 0;
  const currencySymbol = event.currency === "INR" ? "\u20B9" : "$";
  const gradient = getEventGradient(event.title);

  if (variant === "featured") {
    return (
      <AnimatedPressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[styles.featuredContainer, animatedStyle]}
      >
        <View style={styles.featuredImageContainer}>
          {event.imageUrl ? (
            <Image source={{ uri: event.imageUrl }} style={styles.featuredImage} />
          ) : (
            <LinearGradient
              colors={gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.featuredPlaceholder}
            >
              <Feather name="music" size={48} color="rgba(255,255,255,0.3)" />
            </LinearGradient>
          )}
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.85)"]}
            style={styles.featuredGradient}
          />
          <View style={styles.featuredOverlay}>
            <View style={styles.featuredDateBadge}>
              <ThemedText style={styles.featuredMonth}>{month.toUpperCase()}</ThemedText>
              <ThemedText style={styles.featuredDay}>{day}</ThemedText>
            </View>
            <View style={styles.featuredContent}>
              <ThemedText style={styles.featuredTitle} numberOfLines={2}>
                {event.title}
              </ThemedText>
              <View style={styles.featuredMeta}>
                <Feather name="map-pin" size={12} color="#CCC" />
                <ThemedText style={styles.featuredLocation} numberOfLines={1}>
                  {event.venue}
                </ThemedText>
              </View>
            </View>
            <View style={styles.featuredFooter}>
              <ThemedText style={styles.featuredPrice}>
                {currencySymbol}{event.price.toLocaleString()}
              </ThemedText>
              {isSoldOut ? (
                <View style={styles.soldOutBadge}>
                  <ThemedText style={styles.soldOutText}>Sold Out</ThemedText>
                </View>
              ) : (
                <View style={styles.availableBadgeDark}>
                  <ThemedText style={styles.availableTextDark}>
                    {availableTickets.toLocaleString()} left
                  </ThemedText>
                </View>
              )}
            </View>
          </View>
        </View>
      </AnimatedPressable>
    );
  }

  if (variant === "compact") {
    return (
      <AnimatedPressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[styles.compactCard, animatedStyle]}
      >
        <LinearGradient
          colors={gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.compactGradient}
        >
          {event.imageUrl ? (
            <Image source={{ uri: event.imageUrl }} style={styles.compactImage} />
          ) : null}
          <View style={styles.compactOverlay}>
            <View style={styles.compactDateBadge}>
              <ThemedText style={styles.compactMonth}>{month.toUpperCase()}</ThemedText>
              <ThemedText style={styles.compactDay}>{day}</ThemedText>
            </View>
          </View>
        </LinearGradient>
        <View style={styles.compactContent}>
          <ThemedText style={[styles.compactTitle, { color: theme.text }]} numberOfLines={2}>
            {event.title}
          </ThemedText>
          <ThemedText style={[styles.compactVenue, { color: theme.textSecondary }]} numberOfLines={1}>
            {event.venue}
          </ThemedText>
          <ThemedText style={[styles.compactPrice, { color: theme.text }]}>
            {currencySymbol}{event.price.toLocaleString()}
          </ThemedText>
        </View>
      </AnimatedPressable>
    );
  }

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.container,
        {
          backgroundColor: theme.cardBackground,
        },
        animatedStyle,
      ]}
    >
      <View style={styles.leftSection}>
        {event.imageUrl ? (
          <Image source={{ uri: event.imageUrl }} style={styles.thumbnail} />
        ) : (
          <LinearGradient
            colors={gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.dateContainer}
          >
            <ThemedText style={styles.dateMonth}>
              {month.toUpperCase()}
            </ThemedText>
            <ThemedText style={styles.dateDay}>{day}</ThemedText>
            <ThemedText style={styles.dateWeekday}>
              {weekday}
            </ThemedText>
          </LinearGradient>
        )}
      </View>

      <View style={styles.content}>
        <ThemedText type="h4" numberOfLines={2} style={styles.title}>
          {event.title}
        </ThemedText>

        <View style={styles.infoRow}>
          <Feather name="map-pin" size={13} color={theme.textSecondary} />
          <ThemedText style={[styles.infoText, { color: theme.textSecondary }]} numberOfLines={1}>
            {event.venue}, {event.location}
          </ThemedText>
        </View>

        <View style={styles.infoRow}>
          <Feather name="calendar" size={13} color={theme.textSecondary} />
          <ThemedText style={[styles.infoText, { color: theme.textSecondary }]}>
            {new Date(event.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })} at {event.time}
          </ThemedText>
        </View>

        <View style={styles.footer}>
          <ThemedText style={[styles.price, { color: theme.text }]}>
            {currencySymbol}{event.price.toLocaleString()}
          </ThemedText>
          
          {isSoldOut ? (
            <View style={styles.soldOutBadge}>
              <ThemedText style={styles.soldOutText}>Sold Out</ThemedText>
            </View>
          ) : (
            <View style={[styles.availableBadge, { backgroundColor: isDark ? "rgba(16,185,129,0.15)" : "#E8F5E9" }]}>
              <ThemedText style={[styles.availableText, { color: "#10B981" }]}>
                {availableTickets.toLocaleString()} left
              </ThemedText>
            </View>
          )}
        </View>
      </View>

      <View style={styles.arrow}>
        <Feather name="chevron-right" size={20} color={theme.textSecondary} />
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  leftSection: {
    marginRight: Spacing.md,
  },
  thumbnail: {
    width: 72,
    height: 80,
    borderRadius: BorderRadius.md,
    resizeMode: "cover",
  },
  dateContainer: {
    width: 64,
    height: 80,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  dateMonth: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    color: "rgba(255,255,255,0.85)",
  },
  dateDay: {
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 30,
    color: "#FFF",
  },
  dateWeekday: {
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(255,255,255,0.75)",
  },
  content: {
    flex: 1,
  },
  title: {
    marginBottom: Spacing.xs,
    fontSize: 16,
    fontWeight: "700",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    marginBottom: 2,
  },
  infoText: {
    fontSize: 13,
    flex: 1,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: Spacing.sm,
  },
  price: {
    fontSize: 18,
    fontWeight: "800",
  },
  soldOutBadge: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  soldOutText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#DC2626",
  },
  availableBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  availableText: {
    fontSize: 11,
    fontWeight: "700",
  },
  arrow: {
    marginLeft: Spacing.sm,
  },
  featuredContainer: {
    marginBottom: Spacing.lg,
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  featuredImageContainer: {
    height: 220,
    position: "relative",
  },
  featuredImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  featuredPlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  featuredGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 160,
  },
  featuredOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.lg,
  },
  featuredDateBadge: {
    position: "absolute",
    top: -170,
    left: Spacing.lg,
    backgroundColor: "rgba(255,255,255,0.95)",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  featuredMonth: {
    fontSize: 10,
    fontWeight: "700",
    color: "#666",
    letterSpacing: 0.5,
  },
  featuredDay: {
    fontSize: 24,
    fontWeight: "800",
    color: "#000",
  },
  featuredContent: {
    marginBottom: Spacing.sm,
  },
  featuredTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFF",
    marginBottom: 6,
  },
  featuredMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  featuredLocation: {
    fontSize: 14,
    color: "#DDD",
  },
  featuredFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  featuredPrice: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFF",
  },
  availableBadgeDark: {
    backgroundColor: "rgba(16, 185, 129, 0.25)",
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
  },
  availableTextDark: {
    fontSize: 12,
    fontWeight: "700",
    color: "#34D399",
  },
  compactCard: {
    width: 160,
    marginRight: Spacing.md,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    backgroundColor: "transparent",
  },
  compactGradient: {
    height: 100,
    position: "relative",
  },
  compactImage: {
    ...StyleSheet.absoluteFillObject,
    resizeMode: "cover",
  },
  compactOverlay: {
    ...StyleSheet.absoluteFillObject,
    padding: Spacing.sm,
  },
  compactDateBadge: {
    backgroundColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.xs,
    alignItems: "center",
    alignSelf: "flex-start",
  },
  compactMonth: {
    fontSize: 8,
    fontWeight: "700",
    color: "#666",
  },
  compactDay: {
    fontSize: 14,
    fontWeight: "800",
    color: "#000",
  },
  compactContent: {
    padding: Spacing.sm,
  },
  compactTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 2,
  },
  compactVenue: {
    fontSize: 11,
    marginBottom: 4,
  },
  compactPrice: {
    fontSize: 14,
    fontWeight: "800",
  },
});
