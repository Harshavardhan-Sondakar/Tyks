import React from "react";
import { View, StyleSheet, ScrollView, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useQuery } from "@tanstack/react-query";

import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { StatCard } from "@/components/StatCard";
import { ThemedText } from "@/components/ThemedText";
import { storage } from "@/lib/storage";
import { Event } from "@/types";

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();
  const { accessToken } = useAuth();

  const { data: stats, isLoading: statsLoading, refetch: refetchStats, isRefetching } = useQuery({
    queryKey: ["dashboardStats"],
    queryFn: () => (accessToken ? storage.getDashboardStats(accessToken) : null),
    enabled: !!accessToken,
  });

  const { data: events = [], refetch: refetchEvents } = useQuery({
    queryKey: ["events"],
    queryFn: () => storage.getEvents(),
  });

  const topEvents = [...events]
    .sort((a, b) => b.soldTickets - a.soldTickets)
    .slice(0, 5);

  const handleRefresh = () => {
    refetchStats();
    refetchEvents();
  };

  const formatCurrency = (amount: number) => {
    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(1)}L`;
    }
    if (amount >= 1000) {
      return `₹${(amount / 1000).toFixed(1)}K`;
    }
    return `₹${amount}`;
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.xl,
          paddingBottom: tabBarHeight + Spacing.xl,
        },
      ]}
      scrollIndicatorInsets={{ bottom: insets.bottom }}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={handleRefresh}
          tintColor={theme.primary}
        />
      }
    >
      <View style={styles.statsGrid}>
        <View style={styles.statsRow}>
          <StatCard
            title="Revenue"
            value={formatCurrency(stats?.revenue || 0)}
            icon="dollar-sign"
            gradientColors={["#667EEA", "#764BA2"]}
          />
          <View style={styles.statSpacer} />
          <StatCard
            title="Tickets Sold"
            value={stats?.ticketsSold || 0}
            icon="tag"
            gradientColors={["#FF3366", "#FF6B9D"]}
          />
        </View>
        <View style={styles.statsRow}>
          <StatCard
            title="Checked In"
            value={stats?.checkedIn || 0}
            icon="user-check"
            gradientColors={["#00C9A7", "#00E5FF"]}
          />
          <View style={styles.statSpacer} />
          <StatCard
            title="Total Sales"
            value={stats?.totalSales || 0}
            icon="shopping-cart"
            gradientColors={["#FFB800", "#FF8C00"]}
          />
        </View>
      </View>

      <View style={styles.section}>
        <ThemedText type="h3" style={styles.sectionTitle}>
          Top Events
        </ThemedText>

        {topEvents.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={{ color: theme.textSecondary }}>
              No events yet
            </ThemedText>
          </View>
        ) : (
          topEvents.map((event, index) => (
            <TopEventItem
              key={event.id}
              event={event}
              rank={index + 1}
              theme={theme}
            />
          ))
        )}
      </View>
    </ScrollView>
  );
}

function TopEventItem({
  event,
  rank,
  theme,
}: {
  event: Event;
  rank: number;
  theme: any;
}) {
  const progress = event.totalTickets > 0 ? event.soldTickets / event.totalTickets : 0;

  return (
    <View style={[styles.eventItem, { backgroundColor: theme.cardBackground }]}>
      <View style={[styles.rankBadge, { backgroundColor: theme.primary }]}>
        <ThemedText style={styles.rankText}>{rank}</ThemedText>
      </View>
      <View style={styles.eventInfo}>
        <ThemedText type="h4" numberOfLines={1}>
          {event.title}
        </ThemedText>
        <View style={styles.eventMeta}>
          <ThemedText style={[styles.soldText, { color: theme.textSecondary }]}>
            {event.soldTickets} / {event.totalTickets} sold
          </ThemedText>
        </View>
        <View style={[styles.progressBar, { backgroundColor: theme.backgroundSecondary }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${progress * 100}%`, backgroundColor: theme.primary },
            ]}
          />
        </View>
      </View>
      <ThemedText style={[styles.revenue, { color: theme.success }]}>
        ₹{(event.soldTickets * event.price).toLocaleString()}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  statsGrid: {
    marginBottom: Spacing.xl,
  },
  statsRow: {
    flexDirection: "row",
    marginBottom: Spacing.md,
  },
  statSpacer: {
    width: Spacing.md,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.lg,
  },
  emptyCard: {
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
  },
  eventItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    ...Shadows.small,
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  rankText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 14,
  },
  eventInfo: {
    flex: 1,
  },
  eventMeta: {
    marginTop: Spacing.xs,
  },
  soldText: {
    fontSize: 12,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    marginTop: Spacing.sm,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  revenue: {
    fontWeight: "700",
    fontSize: 14,
    marginLeft: Spacing.md,
  },
});
