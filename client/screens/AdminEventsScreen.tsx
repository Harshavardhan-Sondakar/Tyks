import React, { useCallback } from "react";
import { FlatList, View, StyleSheet, RefreshControl, Pressable, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { EmptyState } from "@/components/EmptyState";
import { ThemedText } from "@/components/ThemedText";
import { storage } from "@/lib/storage";
import { Event } from "@/types";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function AdminEventsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();
  const { accessToken } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const queryClient = useQueryClient();

  const { data: events = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["admin-events"],
    queryFn: () => accessToken ? storage.getAllEvents(accessToken) : storage.getEvents(),
    enabled: true,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => storage.deleteEvent(accessToken || "", id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-events"] });
    },
  });

  const handleDelete = (event: Event) => {
    Alert.alert(
      "Delete Event",
      `Are you sure you want to delete "${event.title}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteMutation.mutate(event.id),
        },
      ]
    );
  };

  const handleEdit = (event: Event) => {
    navigation.navigate("CreateEvent", { eventId: event.id });
  };

  const handleCreate = () => {
    navigation.navigate("CreateEvent");
  };

  const renderItem = useCallback(
    ({ item }: { item: Event }) => (
      <AdminEventCard
        event={item}
        theme={theme}
        onEdit={() => handleEdit(item)}
        onDelete={() => handleDelete(item)}
      />
    ),
    [theme]
  );

  const renderEmpty = () => (
    <EmptyState
      image={require("../../assets/images/empty-admin-events.png")}
      title="No Events"
      description="Create your first event to start selling tickets"
      actionLabel="Create Event"
      onAction={handleCreate}
    />
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <FlatList
        data={events}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: headerHeight + Spacing.xl,
            paddingBottom: tabBarHeight + Spacing.xl + 80,
          },
          events.length === 0 && styles.emptyContainer,
        ]}
        scrollIndicatorInsets={{ bottom: insets.bottom }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={theme.primary}
          />
        }
        ListEmptyComponent={renderEmpty}
      />

      <Pressable
        style={[styles.fab, { backgroundColor: theme.primary, shadowColor: theme.primary }]}
        onPress={handleCreate}
        testID="button-create-event"
      >
        <Feather name="plus" size={28} color="#FFF" />
      </Pressable>
    </View>
  );
}

function AdminEventCard({
  event,
  theme,
  onEdit,
  onDelete,
}: {
  event: Event;
  theme: any;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const progress = event.totalTickets > 0 ? event.soldTickets / event.totalTickets : 0;

  return (
    <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardInfo}>
          <ThemedText type="h4" numberOfLines={1}>
            {event.title}
          </ThemedText>
          <ThemedText style={[styles.date, { color: theme.textSecondary }]}>
            {new Date(event.date).toLocaleDateString()}
          </ThemedText>
        </View>
        <View style={styles.actions}>
          <Pressable
            style={[styles.actionButton, { backgroundColor: theme.backgroundSecondary }]}
            onPress={onEdit}
          >
            <Feather name="edit-2" size={16} color={theme.text} />
          </Pressable>
          <Pressable
            style={[styles.actionButton, { backgroundColor: "rgba(255,51,102,0.1)" }]}
            onPress={onDelete}
          >
            <Feather name="trash-2" size={16} color={theme.error} />
          </Pressable>
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <ThemedText style={[styles.statValue, { color: theme.primary }]}>
            {event.soldTickets}
          </ThemedText>
          <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>
            Sold
          </ThemedText>
        </View>
        <View style={styles.stat}>
          <ThemedText style={styles.statValue}>{event.totalTickets}</ThemedText>
          <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>
            Total
          </ThemedText>
        </View>
        <View style={styles.stat}>
          <ThemedText style={[styles.statValue, { color: theme.success }]}>
            ₹{(event.soldTickets * event.price).toLocaleString()}
          </ThemedText>
          <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>
            Revenue
          </ThemedText>
        </View>
      </View>

      <View style={[styles.progressBar, { backgroundColor: theme.backgroundSecondary }]}>
        <View
          style={[
            styles.progressFill,
            { width: `${progress * 100}%`, backgroundColor: theme.primary },
          ]}
        />
      </View>

      <View style={styles.statusRow}>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: event.isPublished ? theme.success : theme.warning },
          ]}
        >
          <ThemedText style={styles.statusText}>
            {event.isPublished ? "Published" : "Draft"}
          </ThemedText>
        </View>
      </View>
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
  emptyContainer: {
    flexGrow: 1,
  },
  card: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    ...Shadows.small,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.lg,
  },
  cardInfo: {
    flex: 1,
  },
  date: {
    fontSize: 12,
    marginTop: Spacing.xs,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: {
    flexDirection: "row",
    marginBottom: Spacing.lg,
  },
  stat: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700",
  },
  statLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: Spacing.md,
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  statusRow: {
    flexDirection: "row",
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.xs,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
    letterSpacing: 0.5,
  },
  fab: {
    position: "absolute",
    right: Spacing.xl,
    bottom: 100,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.large,
  },
});
