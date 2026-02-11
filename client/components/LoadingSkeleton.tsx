import React, { useEffect } from "react";
import { View, StyleSheet, ViewStyle } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  interpolate,
} from "react-native-reanimated";

import { useTheme } from "@/hooks/useTheme";
import { BorderRadius, Spacing } from "@/constants/theme";

interface LoadingSkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function LoadingSkeleton({
  width = "100%",
  height = 20,
  borderRadius = BorderRadius.sm,
  style,
}: LoadingSkeletonProps) {
  const { theme, isDark } = useTheme();
  const shimmer = useSharedValue(0);

  useEffect(() => {
    shimmer.value = withRepeat(
      withTiming(1, { duration: 1500 }),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(shimmer.value, [0, 0.5, 1], [0.3, 0.6, 0.3]),
  }));

  return (
    <Animated.View
      style={[
        styles.skeleton,
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: isDark ? theme.backgroundSecondary : theme.backgroundDefault,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

export function EventCardSkeleton() {
  const { theme, isDark } = useTheme();

  return (
    <View style={[styles.cardContainer, { backgroundColor: theme.cardBackground }]}>
      <LoadingSkeleton height={160} borderRadius={0} />
      <View style={styles.cardContent}>
        <LoadingSkeleton width="80%" height={24} style={styles.mb} />
        <LoadingSkeleton width="60%" height={16} style={styles.mbSm} />
        <LoadingSkeleton width="40%" height={16} style={styles.mbSm} />
        <View style={styles.footerRow}>
          <LoadingSkeleton width={60} height={28} />
          <LoadingSkeleton width={100} height={36} borderRadius={BorderRadius.full} />
        </View>
      </View>
    </View>
  );
}

export function TicketCardSkeleton() {
  const { theme } = useTheme();

  return (
    <View style={[styles.ticketContainer, { backgroundColor: theme.cardBackground }]}>
      <LoadingSkeleton width={78} height={78} borderRadius={BorderRadius.sm} />
      <View style={styles.ticketContent}>
        <LoadingSkeleton width="70%" height={20} style={styles.mbSm} />
        <LoadingSkeleton width="50%" height={14} style={styles.mbSm} />
        <LoadingSkeleton width="40%" height={14} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {},
  cardContainer: {
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    marginBottom: Spacing.lg,
  },
  cardContent: {
    padding: Spacing.lg,
  },
  mb: {
    marginBottom: Spacing.md,
  },
  mbSm: {
    marginBottom: Spacing.sm,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: Spacing.md,
  },
  ticketContainer: {
    flexDirection: "row",
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
  },
  ticketContent: {
    flex: 1,
    marginLeft: Spacing.lg,
    justifyContent: "center",
  },
});
