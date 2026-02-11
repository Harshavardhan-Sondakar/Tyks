import React, { useCallback, useState, useMemo } from "react";
import { FlatList, View, StyleSheet, RefreshControl, Pressable, ActivityIndicator, Platform, ScrollView, Dimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, FadeIn } from "react-native-reanimated";

import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { useResponsive, responsiveValue } from "@/hooks/useResponsive";
import { Spacing, BorderRadius } from "@/constants/theme";
import { TicketCard } from "@/components/TicketCard";
import { EmptyState } from "@/components/EmptyState";
import { TicketCardSkeleton } from "@/components/LoadingSkeleton";
import { ThemedText } from "@/components/ThemedText";
import { storage } from "@/lib/storage";
import { getApiUrl } from "@/lib/query-client";
import { Ticket } from "@/types";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

type TabType = "upcoming" | "past" | "transfers";

interface Transfer {
  id: string;
  ticket_id: string;
  from_user_id: string;
  to_user_id: string;
  status: string;
  expires_at: string;
  tickets: {
    id: string;
    ticket_type: string;
    events: {
      title: string;
      start_date: string;
      venue_name: string;
    };
  };
  from_user: {
    id: string;
    name: string;
    email: string;
  };
}

export default function TicketsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme, isDark } = useTheme();
  const { user, accessToken } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const queryClient = useQueryClient();
  const responsive = useResponsive();
  const [processingTransfer, setProcessingTransfer] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>("upcoming");
  
  const containerMaxWidth = responsiveValue(responsive, { mobile: undefined, tablet: 600, desktop: 560, default: undefined });
  const topPadding = Platform.OS === "web" ? 20 : headerHeight;
  const bottomPadding = Platform.OS === "web" ? 40 : tabBarHeight + 20;
  const horizontalPadding = responsiveValue(responsive, { mobile: Spacing.lg, tablet: Spacing.xl, default: Spacing.lg });

  const { data: tickets = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["tickets", user?.id],
    queryFn: () => (accessToken ? storage.getUserTickets(accessToken) : []),
    enabled: !!accessToken,
  });

  const { data: incomingTransfers = [] } = useQuery<Transfer[]>({
    queryKey: ["transfers", "incoming", user?.id],
    queryFn: async () => {
      if (!accessToken) return [];
      const baseUrl = getApiUrl();
      const res = await fetch(new URL("/api/transfers/incoming", baseUrl), {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) return [];
      const data = await res.json();
      return data.transfers || [];
    },
    enabled: !!accessToken,
  });

  const acceptMutation = useMutation({
    mutationFn: async (transferId: string) => {
      setProcessingTransfer(transferId);
      const baseUrl = getApiUrl();
      const res = await fetch(new URL(`/api/transfers/${transferId}/accept`, baseUrl), {
        method: "POST",
        headers: { 
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to accept transfer");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      setProcessingTransfer(null);
    },
    onError: () => setProcessingTransfer(null),
  });

  const declineMutation = useMutation({
    mutationFn: async (transferId: string) => {
      setProcessingTransfer(transferId);
      const baseUrl = getApiUrl();
      const res = await fetch(new URL(`/api/transfers/${transferId}/decline`, baseUrl), {
        method: "POST",
        headers: { 
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to decline transfer");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
      setProcessingTransfer(null);
    },
    onError: () => setProcessingTransfer(null),
  });

  const sortedTickets = [...tickets].sort((a, b) => {
    if (a.status === "ACTIVE" && b.status !== "ACTIVE") return -1;
    if (a.status !== "ACTIVE" && b.status === "ACTIVE") return 1;
    return new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime();
  });

  // Categorize tickets
  const upcomingTickets = useMemo(() => {
    return sortedTickets.filter(t => {
      if (t.status !== "ACTIVE") return false;
      if (!t.event?.date) return true;
      const eventDate = new Date(t.event.date);
      return eventDate >= new Date();
    });
  }, [sortedTickets]);

  const pastTickets = useMemo(() => {
    return sortedTickets.filter(t => {
      if (t.status === "USED") return true;
      if (!t.event?.date) return false;
      const eventDate = new Date(t.event.date);
      return eventDate < new Date();
    });
  }, [sortedTickets]);

  const currentTickets = activeTab === "upcoming" ? upcomingTickets : activeTab === "past" ? pastTickets : [];

  const handleTicketPress = (ticket: Ticket) => {
    navigation.navigate("TicketDetail", { ticketId: ticket.id });
  };

  const renderItem = useCallback(
    ({ item, index }: { item: Ticket; index: number }) => (
      <Animated.View entering={FadeInDown.delay(index * 50).springify()}>
        <TicketCard ticket={item} onPress={() => handleTicketPress(item)} />
      </Animated.View>
    ),
    []
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const renderIncomingTransfers = () => {
    if (activeTab !== "transfers" || incomingTransfers.length === 0) return null;

    return (
      <View style={styles.transfersContainer}>
        {incomingTransfers.map((transfer, index) => (
          <Animated.View 
            key={transfer.id}
            entering={FadeInDown.delay(index * 100).springify()}
          >
            <LinearGradient
              colors={isDark ? ['#1F2937', '#111827'] : ['#FFFFFF', '#F9FAFB']}
              style={[styles.transferCard, { borderColor: theme.border }]}
            >
              <View style={styles.transferHeader}>
                <View style={[styles.transferIconContainer, { backgroundColor: theme.primary + '20' }]}>
                  <Feather name="gift" size={20} color={theme.primary} />
                </View>
                <View style={styles.transferHeaderText}>
                  <ThemedText style={[styles.transferLabel, { color: theme.textSecondary }]}>
                    Transfer Request
                  </ThemedText>
                  <ThemedText style={[styles.transferFrom, { color: theme.text }]}>
                    From {transfer.from_user?.name || transfer.from_user?.email}
                  </ThemedText>
                </View>
              </View>

              <View style={[styles.transferTicketInfo, { backgroundColor: isDark ? '#374151' : '#F3F4F6' }]}>
                <View style={styles.transferTicketHeader}>
                  <Feather name="gift" size={16} color={theme.primary} />
                  <ThemedText style={[styles.transferEventName, { color: theme.text }]} numberOfLines={1}>
                    {transfer.tickets?.events?.title || "Event"}
                  </ThemedText>
                </View>
                <View style={styles.transferMetaRow}>
                  <Feather name="calendar" size={12} color={theme.textSecondary} />
                  <ThemedText style={[styles.transferMeta, { color: theme.textSecondary }]}>
                    {formatDate(transfer.tickets?.events?.start_date || "")}
                  </ThemedText>
                  <View style={styles.transferDot} />
                  <ThemedText style={[styles.transferMeta, { color: theme.textSecondary }]}>
                    {transfer.tickets?.ticket_type || "General"}
                  </ThemedText>
                </View>
              </View>

              <View style={styles.transferActions}>
                {processingTransfer === transfer.id ? (
                  <View style={styles.transferProcessing}>
                    <ActivityIndicator size="small" color={theme.primary} />
                  </View>
                ) : (
                  <>
                    <Pressable
                      style={[styles.declineButton, { backgroundColor: isDark ? '#374151' : '#F3F4F6' }]}
                      onPress={() => declineMutation.mutate(transfer.id)}
                      testID={`button-decline-transfer-${transfer.id}`}
                    >
                      <ThemedText style={[styles.declineButtonText, { color: theme.text }]}>
                        Decline
                      </ThemedText>
                    </Pressable>
                    <LinearGradient
                      colors={[theme.primary, theme.primary + 'DD']}
                      style={styles.acceptButton}
                    >
                      <Pressable
                        style={styles.acceptButtonInner}
                        onPress={() => acceptMutation.mutate(transfer.id)}
                        testID={`button-accept-transfer-${transfer.id}`}
                      >
                        <Feather name="check" size={18} color="#FFFFFF" />
                        <ThemedText style={styles.acceptButtonText}>
                          Accept
                        </ThemedText>
                      </Pressable>
                    </LinearGradient>
                  </>
                )}
              </View>
            </LinearGradient>
          </Animated.View>
        ))}
      </View>
    );
  };

  const renderEmpty = () => {
    const emptyConfig = {
      upcoming: {
        title: "No Upcoming Events",
        description: "You don't have any upcoming events. Explore and book your next experience!",
        icon: "calendar" as const,
      },
      past: {
        title: "No Past Events",
        description: "Your event history will appear here once you attend events.",
        icon: "clock" as const,
      },
      transfers: {
        title: "No Pending Transfers",
        description: "You don't have any pending ticket transfers at the moment.",
        icon: "gift" as const,
      },
    };

    const config = emptyConfig[activeTab];

    return (
      <Animated.View entering={FadeIn} style={styles.emptyStateContainer}>
        <View style={[styles.emptyIconContainer, { backgroundColor: theme.primary + '15' }]}>
          <Feather name={config.icon} size={48} color={theme.primary} />
        </View>
        <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
          {config.title}
        </ThemedText>
        <ThemedText style={[styles.emptyDescription, { color: theme.textSecondary }]}>
          {config.description}
        </ThemedText>
        {activeTab === "upcoming" && (
          <Pressable
            style={[styles.exploreButton, { backgroundColor: theme.primary }]}
            onPress={() => navigation.navigate("MainTabs")}
          >
            <ThemedText style={styles.exploreButtonText}>Explore Events</ThemedText>
            <Feather name="arrow-right" size={16} color="#FFFFFF" />
          </Pressable>
        )}
      </Animated.View>
    );
  };

  const renderLoading = () => (
    <View style={styles.loadingContainer}>
      <TicketCardSkeleton />
      <TicketCardSkeleton />
      <TicketCardSkeleton />
    </View>
  );

  const handleRefresh = () => {
    refetch();
    queryClient.invalidateQueries({ queryKey: ["transfers", "incoming"] });
  };

  const showEmptyState = 
    (activeTab === "upcoming" && upcomingTickets.length === 0) ||
    (activeTab === "past" && pastTickets.length === 0) ||
    (activeTab === "transfers" && incomingTransfers.length === 0);

  const renderTabBar = () => {
    const tabs: { key: TabType; label: string; count: number }[] = [
      { key: "upcoming", label: "Upcoming", count: upcomingTickets.length },
      { key: "past", label: "Past", count: pastTickets.length },
      { key: "transfers", label: "Transfers", count: incomingTransfers.length },
    ];

    return (
      <View style={[styles.tabBar, { backgroundColor: theme.backgroundRoot }]}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBarContent}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[
                  styles.tab,
                  { 
                    backgroundColor: isActive 
                      ? (isDark ? '#374151' : '#FFFFFF')
                      : 'transparent',
                  },
                ]}
              >
                <ThemedText
                  style={[
                    styles.tabLabel,
                    { 
                      color: isActive ? theme.text : theme.textSecondary,
                      fontWeight: isActive ? '600' : '400',
                    },
                  ]}
                >
                  {tab.label}
                </ThemedText>
                {tab.count > 0 && (
                  <View style={[styles.tabBadge, { backgroundColor: isActive ? theme.primary : theme.textSecondary }]}>
                    <ThemedText style={styles.tabBadgeText}>{tab.count}</ThemedText>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const showContent = !isLoading && (
    activeTab === "transfers" ? incomingTransfers.length > 0 : currentTickets.length > 0
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <LinearGradient
        colors={isDark ? ['#1F2937', theme.backgroundRoot] : [theme.primary + '08', theme.backgroundRoot]}
        style={styles.headerGradient}
      >
        <View style={[styles.header, { paddingTop: topPadding + 12 }]}>
          <ThemedText style={[styles.headerTitle, { color: theme.text }]}>My Tickets</ThemedText>
          <ThemedText style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
            {tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'}
          </ThemedText>
        </View>
        {renderTabBar()}
      </LinearGradient>

      {activeTab === "transfers" ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: bottomPadding,
              paddingHorizontal: horizontalPadding,
            },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={handleRefresh}
              tintColor={theme.primary}
            />
          }
        >
          {isLoading ? renderLoading() : (showContent ? renderIncomingTransfers() : renderEmpty())}
        </ScrollView>
      ) : (
        <FlatList
          data={currentTickets}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingBottom: bottomPadding,
              paddingHorizontal: horizontalPadding,
            },
            !showContent && styles.emptyListContent,
          ]}
          scrollIndicatorInsets={{ bottom: insets.bottom }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={handleRefresh}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={isLoading ? renderLoading : renderEmpty}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerGradient: {
    paddingBottom: Spacing.md,
  },
  header: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: "700",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 15,
    fontWeight: "400",
  },
  tabBar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  tabBarContent: {
    gap: Spacing.sm,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
  },
  tabLabel: {
    fontSize: 15,
  },
  tabBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  listContent: {
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  scrollContent: {
    paddingTop: Spacing.lg,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  loadingContainer: {
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  // Empty State
  emptyStateContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing["5xl"],
    paddingVertical: Spacing["5xl"] * 2,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xl,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: Spacing.sm,
    textAlign: "center",
  },
  emptyDescription: {
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  exploreButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    gap: Spacing.sm,
  },
  exploreButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  // Transfers
  transfersContainer: {
    gap: Spacing.lg,
  },
  transferCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  transferHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  transferIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  transferHeaderText: {
    flex: 1,
  },
  transferLabel: {
    fontSize: 12,
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  transferFrom: {
    fontSize: 16,
    fontWeight: "600",
  },
  transferTicketInfo: {
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  transferTicketHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  transferEventName: {
    fontSize: 15,
    fontWeight: "600",
    flex: 1,
  },
  transferMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  transferMeta: {
    fontSize: 13,
  },
  transferDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: "#9CA3AF",
  },
  transferActions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  transferProcessing: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md,
  },
  declineButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  declineButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  acceptButton: {
    flex: 1,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
  },
  acceptButtonInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
  },
  acceptButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
