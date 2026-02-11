import React, { useCallback } from "react";
import { FlatList, View, StyleSheet, RefreshControl, SectionList } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useQuery } from "@tanstack/react-query";

import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { ScanHistoryItem } from "@/components/ScanHistoryItem";
import { EmptyState } from "@/components/EmptyState";
import { ThemedText } from "@/components/ThemedText";
import { storage } from "@/lib/storage";
import { CheckIn, Ticket, Event } from "@/types";

interface SectionData {
  title: string;
  data: Array<{
    checkIn: CheckIn;
    ticket?: Ticket;
    event?: Event;
  }>;
}

export default function ScanHistoryScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();

  const { data: checkIns = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["checkIns"],
    queryFn: () => storage.getCheckIns(),
  });

  const { data: tickets = [] } = useQuery({
    queryKey: ["tickets"],
    queryFn: () => storage.getTickets(),
  });

  const { data: events = [] } = useQuery({
    queryKey: ["events"],
    queryFn: () => storage.getEvents(),
  });

  const enrichedCheckIns = checkIns
    .sort((a, b) => new Date(b.scanTime).getTime() - new Date(a.scanTime).getTime())
    .map((checkIn) => {
      const ticket = tickets.find((t) => t.id === checkIn.ticketId);
      const event = ticket ? events.find((e) => e.id === ticket.eventId) : undefined;
      return { checkIn, ticket, event };
    });

  const groupedByDate = enrichedCheckIns.reduce<Record<string, typeof enrichedCheckIns>>(
    (acc, item) => {
      const date = new Date(item.checkIn.scanTime).toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      });
      if (!acc[date]) acc[date] = [];
      acc[date].push(item);
      return acc;
    },
    {}
  );

  const sections: SectionData[] = Object.entries(groupedByDate).map(([title, data]) => ({
    title,
    data,
  }));

  const renderItem = useCallback(
    ({ item }: { item: { checkIn: CheckIn; ticket?: Ticket; event?: Event } }) => (
      <ScanHistoryItem
        checkIn={item.checkIn}
        ticketHolder="Attendee"
        eventTitle={item.event?.title}
      />
    ),
    []
  );

  const renderSectionHeader = ({ section }: { section: SectionData }) => (
    <View style={[styles.sectionHeader, { backgroundColor: theme.backgroundRoot }]}>
      <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>
        {section.title}
      </ThemedText>
    </View>
  );

  const renderEmpty = () => (
    <EmptyState
      image={require("../../assets/images/empty-history.png")}
      title="No Scan History"
      description="Scanned tickets will appear here"
    />
  );

  if (enrichedCheckIns.length === 0 && !isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
        <View style={{ paddingTop: headerHeight + Spacing.xl }}>
          {renderEmpty()}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <SectionList
        sections={sections}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        keyExtractor={(item) => item.checkIn.id}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: headerHeight + Spacing.xl,
            paddingBottom: tabBarHeight + Spacing.xl,
          },
        ]}
        scrollIndicatorInsets={{ bottom: insets.bottom }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={theme.primary}
          />
        }
        stickySectionHeadersEnabled={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
  },
  sectionHeader: {
    paddingVertical: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
});
