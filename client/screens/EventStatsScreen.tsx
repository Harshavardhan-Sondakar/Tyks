import React from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute, RouteProp } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";

import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { useResponsive, responsiveValue } from "@/hooks/useResponsive";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { ThemedText } from "@/components/ThemedText";
import { storage } from "@/lib/storage";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type EventStatsRouteProp = RouteProp<RootStackParamList, "EventStats">;

export default function EventStatsScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { accessToken } = useAuth();
  const route = useRoute<EventStatsRouteProp>();
  const responsive = useResponsive();
  const { eventId } = route.params;
  
  const contentPadding = responsiveValue(responsive, { mobile: Spacing.md, tablet: Spacing.lg, desktop: Spacing.xl, default: Spacing.md });
  const topPadding = Platform.OS === "web" ? 20 : insets.top + 10;
  const bottomPadding = Platform.OS === "web" ? 40 : insets.bottom + 20;

  const { data: event, refetch: refetchEvent } = useQuery({
    queryKey: ["event", eventId],
    queryFn: () => storage.getEvent(eventId),
    enabled: !!eventId,
  });

  const { data: stats, refetch: refetchStats, isRefetching } = useQuery({
    queryKey: ["event-stats", eventId],
    queryFn: () => storage.getEventStats(accessToken!, eventId),
    enabled: !!accessToken && !!eventId,
    refetchInterval: 30000,
  });

  const handleRefresh = () => {
    refetchEvent();
    refetchStats();
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { 
            paddingTop: topPadding, 
            paddingBottom: bottomPadding,
            paddingHorizontal: contentPadding,
            maxWidth: responsive.containerMaxWidth,
            alignSelf: responsive.isWeb && responsive.isDesktop ? "center" : undefined,
            width: responsive.isWeb && responsive.isDesktop ? "100%" : undefined,
          },
        ]}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={handleRefresh} tintColor={theme.primary} />
        }
      >
        {event && (
          <View style={[styles.eventHeader, { backgroundColor: theme.cardBackground }]}>
            <ThemedText type="h4" numberOfLines={2}>{event.title}</ThemedText>
            <ThemedText style={[styles.eventMeta, { color: theme.textSecondary }]}>
              {event.date} • {event.venue || event.location}
            </ThemedText>
          </View>
        )}

        <View style={styles.statsGrid}>
          <StatCard
            icon="tag"
            value={(stats?.ticketsSold || 0).toString()}
            label="TICKETS SOLD"
            theme={theme}
          />
          <StatCard
            icon="users"
            value={(stats?.checkedIn || 0).toString()}
            label="CHECKED IN"
            theme={theme}
          />
          <StatCard
            icon="dollar-sign"
            iconComponent={<ThemedText style={[styles.currencyIcon, { color: theme.text }]}>₹</ThemedText>}
            value={`₹${(stats?.revenue || 0).toLocaleString("en-IN")}`}
            label="REVENUE"
            theme={theme}
            fullWidth
          />
        </View>

        <View style={styles.section}>
          <ThemedText type="h4" style={styles.sectionTitle}>Revenue by Ticket Type</ThemedText>
          
          {stats?.ticketTypeBreakdown && stats.ticketTypeBreakdown.length > 0 ? (
            stats.ticketTypeBreakdown.map((type, index) => (
              <TicketTypeCard
                key={index}
                name={type.name}
                sold={type.sold}
                total={type.total}
                revenue={type.revenue}
                price={type.price}
                theme={theme}
              />
            ))
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: theme.cardBackground }]}>
              <Feather name="inbox" size={32} color={theme.textSecondary} />
              <ThemedText style={{ color: theme.textSecondary, marginTop: Spacing.sm }}>
                No ticket data available
              </ThemedText>
            </View>
          )}
        </View>

        {stats && stats.ticketsSold > 0 && (
          <View style={styles.section}>
            <ThemedText type="h4" style={styles.sectionTitle}>Check-in Progress</ThemedText>
            <View style={[styles.progressCard, { backgroundColor: theme.cardBackground }]}>
              <View style={styles.progressHeader}>
                <ThemedText style={styles.progressLabel}>
                  {stats.checkedIn} / {stats.ticketsSold} checked in
                </ThemedText>
                <ThemedText style={[styles.progressPercent, { color: theme.success }]}>
                  {stats.ticketsSold > 0 ? Math.round((stats.checkedIn / stats.ticketsSold) * 100) : 0}%
                </ThemedText>
              </View>
              <View style={[styles.progressBarBg, { backgroundColor: theme.backgroundSecondary }]}>
                <View 
                  style={[
                    styles.progressBarFill, 
                    { 
                      width: `${stats.ticketsSold > 0 ? (stats.checkedIn / stats.ticketsSold) * 100 : 0}%`,
                      backgroundColor: theme.success 
                    }
                  ]} 
                />
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function StatCard({
  icon,
  iconComponent,
  value,
  label,
  theme,
  fullWidth,
}: {
  icon: string;
  iconComponent?: React.ReactNode;
  value: string;
  label: string;
  theme: any;
  fullWidth?: boolean;
}) {
  return (
    <View style={[styles.statCard, fullWidth && styles.statCardFull, { backgroundColor: theme.cardBackground, borderColor: theme.border }]}>
      <View style={[styles.statIconContainer, { backgroundColor: theme.backgroundSecondary }]}>
        {iconComponent || <Feather name={icon as any} size={18} color={theme.textSecondary} />}
      </View>
      <ThemedText style={styles.statValue}>{value}</ThemedText>
      <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>{label}</ThemedText>
    </View>
  );
}

function TicketTypeCard({
  name,
  sold,
  total,
  revenue,
  price,
  theme,
}: {
  name: string;
  sold: number;
  total: number;
  revenue: number;
  price: number;
  theme: any;
}) {
  const progress = total > 0 ? (sold / total) * 100 : 0;

  return (
    <View style={[styles.ticketTypeCard, { backgroundColor: theme.cardBackground }]}>
      <View style={styles.ticketTypeHeader}>
        <View>
          <ThemedText style={styles.ticketTypeName}>{name}</ThemedText>
          <ThemedText style={[styles.ticketTypePrice, { color: theme.textSecondary }]}>
            ₹{price.toLocaleString("en-IN")} per ticket
          </ThemedText>
        </View>
        <ThemedText style={[styles.ticketTypeRevenue, { color: theme.success }]}>
          ₹{revenue.toLocaleString("en-IN")}
        </ThemedText>
      </View>
      <View style={styles.ticketTypeMeta}>
        <ThemedText style={[styles.ticketTypeSold, { color: theme.textSecondary }]}>
          {sold} / {total} sold
        </ThemedText>
      </View>
      <View style={[styles.progressBarBg, { backgroundColor: theme.backgroundSecondary }]}>
        <View 
          style={[
            styles.progressBarFill, 
            { 
              width: `${Math.min(progress, 100)}%`,
              backgroundColor: theme.primary 
            }
          ]} 
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: Spacing.lg },
  eventHeader: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
    ...Shadows.small,
  },
  eventMeta: {
    fontSize: 13,
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    minWidth: "45%",
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    ...Shadows.small,
  },
  statCardFull: {
    minWidth: "100%",
  },
  statIconContainer: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.md,
  },
  currencyIcon: {
    fontSize: 18,
    fontWeight: "700",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  ticketTypeCard: {
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    ...Shadows.small,
  },
  ticketTypeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.sm,
  },
  ticketTypeName: {
    fontWeight: "600",
    fontSize: 15,
  },
  ticketTypePrice: {
    fontSize: 12,
    marginTop: 2,
  },
  ticketTypeRevenue: {
    fontWeight: "700",
    fontSize: 16,
  },
  ticketTypeMeta: {
    marginBottom: Spacing.sm,
  },
  ticketTypeSold: {
    fontSize: 12,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 3,
  },
  progressCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    ...Shadows.small,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  progressLabel: {
    fontWeight: "500",
  },
  progressPercent: {
    fontWeight: "700",
  },
  emptyCard: {
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
    ...Shadows.small,
  },
});
