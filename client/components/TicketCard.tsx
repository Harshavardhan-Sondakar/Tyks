import React from "react";
import { View, StyleSheet, Pressable, Image } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { Ticket } from "@/types";

interface TicketCardProps {
  ticket: Ticket;
  onPress: () => void;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function TicketCard({ ticket, onPress }: TicketCardProps) {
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

  const isUsed = ticket.status === "USED";
  const event = ticket.event;

  const formatDate = (dateStr: string) => {
    try {
      if (!dateStr) return { day: "--", month: "---", weekday: "---" };
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) {
        return { day: "--", month: "---", weekday: "---" };
      }
      const day = date.getDate();
      const month = date.toLocaleDateString("en-US", { month: "short" });
      const weekday = date.toLocaleDateString("en-US", { weekday: "short" });
      return { day, month, weekday };
    } catch {
      return { day: "--", month: "---", weekday: "---" };
    }
  };

  const formatTime = (timeStr: string) => {
    if (!timeStr) return "";
    try {
      const [hours, minutes] = timeStr.split(":");
      const hour = parseInt(hours);
      if (isNaN(hour)) return timeStr;
      const ampm = hour >= 12 ? "PM" : "AM";
      const displayHour = hour % 12 || 12;
      return `${displayHour}:${minutes} ${ampm}`;
    } catch {
      return timeStr;
    }
  };

  const { day, month, weekday } = formatDate(event?.date || "");

  const gradientColors = isDark 
    ? ['#1F2937', '#111827']
    : ['#FFFFFF', '#F9FAFB'];

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.container,
        {
          opacity: isUsed ? 0.7 : 1,
        },
        animatedStyle,
      ]}
    >
      <LinearGradient
        colors={gradientColors}
        style={[styles.gradient, { borderColor: theme.border }]}
      >
        {/* Background Pattern */}
        <View style={styles.backgroundPattern}>
          <View style={[styles.patternCircle, { backgroundColor: theme.primary + '08' }]} />
          <View style={[styles.patternCircle2, { backgroundColor: theme.primary + '05' }]} />
        </View>

        <View style={styles.content}>
          {/* Event Image Thumbnail */}
          {event?.imageUrl && (
            <View style={styles.imageContainer}>
              <Image
                source={{ uri: event.imageUrl }}
                style={styles.eventImage}
                resizeMode="cover"
              />
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.4)']}
                style={styles.imageGradient}
              />
            </View>
          )}

          {/* Date Badge */}
          <View style={styles.dateSection}>
            <LinearGradient
              colors={isUsed 
                ? (isDark ? ['#374151', '#1F2937'] : ['#F3F4F6', '#E5E7EB'])
                : [theme.primary + '20', theme.primary + '10']
              }
              style={styles.dateContainer}
            >
              <ThemedText style={[styles.dateMonth, { color: isUsed ? theme.textSecondary : theme.primary }]}>
                {String(month).toUpperCase()}
              </ThemedText>
              <ThemedText style={[styles.dateDay, { color: isUsed ? theme.textSecondary : theme.text }]}>
                {day}
              </ThemedText>
              <ThemedText style={[styles.dateWeekday, { color: theme.textSecondary }]}>
                {weekday}
              </ThemedText>
            </LinearGradient>
          </View>

          {/* Ticket Details */}
          <View style={styles.details}>
            <View style={styles.titleRow}>
              <ThemedText type="h4" numberOfLines={2} style={styles.title}>
                {event?.title || "Event Ticket"}
              </ThemedText>
              <View style={styles.arrowContainer}>
                <Feather name="arrow-up-right" size={18} color={theme.textSecondary} />
              </View>
            </View>

            <View style={styles.metaContainer}>
              <View style={styles.infoRow}>
                <View style={[styles.iconCircle, { backgroundColor: theme.primary + '15' }]}>
                  <Feather name="map-pin" size={11} color={theme.primary} />
                </View>
                <ThemedText style={[styles.infoText, { color: theme.textSecondary }]} numberOfLines={1}>
                  {event?.venue || "Venue"}
                </ThemedText>
              </View>

              <View style={styles.infoRow}>
                <View style={[styles.iconCircle, { backgroundColor: theme.primary + '15' }]}>
                  <Feather name="clock" size={11} color={theme.primary} />
                </View>
                <ThemedText style={[styles.infoText, { color: theme.textSecondary }]}>
                  {event?.time ? formatTime(event.time) : "TBA"}
                </ThemedText>
              </View>
            </View>

            {/* Footer with Status */}
            <View style={styles.footer}>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: isUsed
                      ? (isDark ? "rgba(107,114,128,0.2)" : "#F3F4F6")
                      : (isDark ? "rgba(16,185,129,0.15)" : "#ECFDF5"),
                    borderColor: isUsed ? "#9CA3AF" : "#10B981",
                  },
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: isUsed ? "#9CA3AF" : "#10B981" }]} />
                <ThemedText style={[styles.statusText, { color: isUsed ? "#9CA3AF" : "#10B981" }]}>
                  {isUsed ? "Attended" : "Active"}
                </ThemedText>
              </View>

              {!isUsed && (
                <View style={styles.qrIndicator}>
                  <Feather name="smartphone" size={12} color={theme.textSecondary} />
                  <ThemedText style={[styles.qrText, { color: theme.textSecondary }]}>
                    QR Ready
                  </ThemedText>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Ticket Perforation Effect */}
        <View style={styles.perforationContainer}>
          {[...Array(12)].map((_, i) => (
            <View
              key={i}
              style={[
                styles.perforationDot,
                { backgroundColor: theme.backgroundRoot },
              ]}
            />
          ))}
        </View>
      </LinearGradient>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  gradient: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    overflow: "hidden",
  },
  backgroundPattern: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  patternCircle: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    top: -50,
    right: -30,
  },
  patternCircle2: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    bottom: -20,
    left: -20,
  },
  content: {
    padding: Spacing.lg,
  },
  imageContainer: {
    width: "100%",
    height: 140,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    marginBottom: Spacing.md,
  },
  eventImage: {
    width: "100%",
    height: "100%",
  },
  imageGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
  },
  dateSection: {
    marginBottom: Spacing.md,
  },
  dateContainer: {
    alignSelf: "flex-start",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    minWidth: 70,
    alignItems: "center",
  },
  dateMonth: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 2,
  },
  dateDay: {
    fontSize: 28,
    fontWeight: "800",
    lineHeight: 32,
  },
  dateWeekday: {
    fontSize: 12,
    fontWeight: "500",
  },
  details: {
    gap: Spacing.sm,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 24,
  },
  arrowContainer: {
    marginLeft: Spacing.sm,
    marginTop: 2,
  },
  metaContainer: {
    gap: Spacing.xs,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  iconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  infoText: {
    fontSize: 14,
    flex: 1,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: Spacing.xs,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    gap: 6,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 13,
    fontWeight: "600",
  },
  qrIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  qrText: {
    fontSize: 12,
    fontWeight: "500",
  },
  perforationContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  perforationDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
