import React, { useState, useCallback, useMemo } from "react";
import { 
  FlatList, 
  View, 
  StyleSheet, 
  RefreshControl, 
  Pressable, 
  TextInput,
  ScrollView,
  Image,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { useResponsive, responsiveValue } from "@/hooks/useResponsive";
import { Spacing, BorderRadius } from "@/constants/theme";
import { EmptyState } from "@/components/EmptyState";
import { EventCardSkeleton } from "@/components/LoadingSkeleton";
import { ThemedText } from "@/components/ThemedText";
import { storage } from "@/lib/storage";
import { Event, EventCategory } from "@/types";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const CATEGORIES: { key: EventCategory | "all"; label: string; icon: string }[] = [
  { key: "all", label: "All", icon: "grid" },
  { key: "concert", label: "Concert", icon: "music" },
  { key: "club_party", label: "Club Party", icon: "disc" },
  { key: "festival", label: "Festival", icon: "sun" },
  { key: "comedy", label: "Comedy", icon: "smile" },
  { key: "sports", label: "Sports", icon: "activity" },
  { key: "theater", label: "Theater", icon: "film" },
  { key: "conference", label: "Conference", icon: "briefcase" },
];

export default function EventsScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const { role } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const responsive = useResponsive();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<EventCategory | "all">("all");
  
  const UPCOMING_CARD_WIDTH = responsiveValue(responsive, { mobile: responsive.width * 0.42, tablet: 200, desktop: 220, default: responsive.width * 0.42 });
  const FEATURED_CARD_WIDTH = responsiveValue(responsive, { mobile: responsive.width - Spacing.lg * 2, tablet: 340, desktop: 380, default: responsive.width - Spacing.lg * 2 });
  const contentPadding = responsive.horizontalPadding;
  const topPadding = Platform.OS === "web" ? 60 : insets.top;
  const containerMaxWidth = responsive.containerMaxWidth;

  const { data: events = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["events"],
    queryFn: () => storage.getEvents(),
  });

  const now = new Date();
  
  const upcomingEvents = useMemo(() => 
    events.filter((event) => {
      const eventDate = new Date(event.date);
      return eventDate >= now && event.isPublished;
    }).slice(0, 5),
    [events, now]
  );

  const filteredEvents = useMemo(() => {
    let filtered = events.filter((event) => {
      const eventDate = new Date(event.date);
      return eventDate >= now && event.isPublished;
    });

    if (selectedCategory !== "all") {
      filtered = filtered.filter((e) => e.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (e) =>
          e.title.toLowerCase().includes(query) ||
          e.venue.toLowerCase().includes(query) ||
          e.location.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [events, selectedCategory, searchQuery, now]);

  const handleEventPress = (event: Event) => {
    navigation.navigate("EventDetail", { eventId: event.id });
  };

  const handleCreateEvent = () => {
    navigation.navigate("CreateEvent");
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
    } catch {
      return dateStr;
    }
  };

  const renderUpcomingCard = ({ item }: { item: Event }) => {
    const gradient = getCategoryGradient(item.category || "default");
    const currencySymbol = item.currency === "INR" ? "₹" : "$";

    return (
      <Pressable
        style={[styles.upcomingCard, { backgroundColor: theme.cardBackground, width: UPCOMING_CARD_WIDTH }]}
        onPress={() => handleEventPress(item)}
        android_ripple={{ color: theme.primary + "20" }}
      >
        {item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.upcomingImage}
            resizeMode="cover"
          />
        ) : (
          <LinearGradient
            colors={gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.upcomingImage}
          >
            <Feather name="calendar" size={24} color="rgba(255,255,255,0.4)" />
          </LinearGradient>
        )}
        <View style={styles.upcomingContent}>
          <ThemedText style={[styles.upcomingDate, { color: theme.primary }]}>
            {formatDate(item.date)}
          </ThemedText>
          <ThemedText style={[styles.upcomingTitle, { color: theme.text }]} numberOfLines={2}>
            {item.title}
          </ThemedText>
          <View style={styles.upcomingLocation}>
            <Feather name="map-pin" size={10} color={theme.textSecondary} />
            <ThemedText style={[styles.upcomingLocationText, { color: theme.textSecondary }]} numberOfLines={1}>
              {item.location}
            </ThemedText>
          </View>
          <View style={styles.upcomingPriceRow}>
            <ThemedText style={[styles.upcomingPrice, { color: theme.text }]}>
              {currencySymbol}{item.price.toLocaleString()}
            </ThemedText>
          </View>
        </View>
      </Pressable>
    );
  };

  const getCategoryGradient = (category: string): [string, string] => {
    const gradients: Record<string, [string, string]> = {
      concert: ["#8B5CF6", "#EC4899"],
      club_party: ["#F59E0B", "#EF4444"],
      festival: ["#F97316", "#FBBF24"],
      sports: ["#06B6D4", "#8B5CF6"],
      comedy: ["#10B981", "#3B82F6"],
      theater: ["#EC4899", "#8B5CF6"],
      conference: ["#6366F1", "#8B5CF6"],
      default: ["#FF5733", "#FFA554"],
    };
    return gradients[category] || gradients.default;
  };

  const getAvailabilityBadge = (event: Event) => {
    const available = event.totalTickets - event.soldTickets;
    const percentage = (available / event.totalTickets) * 100;
    
    if (available === 0) {
      return { text: "SOLD OUT", color: "#DC2626", bgColor: "rgba(220, 38, 38, 0.15)" };
    } else if (percentage <= 20) {
      return { text: "SELLING FAST", color: "#EA580C", bgColor: "rgba(234, 88, 12, 0.15)" };
    } else if (percentage <= 50) {
      return { text: `${available} LEFT`, color: "#F59E0B", bgColor: "rgba(245, 158, 11, 0.15)" };
    }
    return null;
  };

  const renderFeaturedCard = ({ item }: { item: Event }) => {
    const gradient = getCategoryGradient(item.category || "default");
    const badge = getAvailabilityBadge(item);
    const currencySymbol = item.currency === "INR" ? "₹" : "$";

    return (
      <Pressable
        style={[styles.featuredCard, { width: FEATURED_CARD_WIDTH }]}
        onPress={() => handleEventPress(item)}
        android_ripple={{ color: "rgba(255,255,255,0.1)" }}
      >
        {item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.featuredImage}
            resizeMode="cover"
          />
        ) : (
          <LinearGradient
            colors={gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.featuredImage}
          />
        )}
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.85)"]}
          style={styles.featuredGradient}
        />
        
        {badge && (
          <View style={[styles.availabilityBadge, { backgroundColor: badge.bgColor }]}>
            <ThemedText style={[styles.availabilityText, { color: badge.color }]}>
              {badge.text}
            </ThemedText>
          </View>
        )}

        <View style={styles.featuredDateBadgeTop}>
          <View style={styles.featuredDateBadgeInner}>
            <ThemedText style={styles.featuredDateMonth}>
              {new Date(item.date).toLocaleDateString("en-US", { month: "short" }).toUpperCase()}
            </ThemedText>
            <ThemedText style={styles.featuredDateDay}>
              {new Date(item.date).getDate()}
            </ThemedText>
          </View>
        </View>

        <View style={styles.featuredContent}>
          <ThemedText style={styles.featuredTitle} numberOfLines={2}>
            {item.title}
          </ThemedText>
          <View style={styles.featuredMeta}>
            <View style={styles.featuredMetaRow}>
              <Feather name="map-pin" size={12} color="rgba(255,255,255,0.8)" />
              <ThemedText style={styles.featuredLocationText} numberOfLines={1}>
                {item.venue}
              </ThemedText>
            </View>
            <View style={styles.featuredFooter}>
              <ThemedText style={styles.featuredPrice}>
                {currencySymbol}{item.price.toLocaleString()}
              </ThemedText>
            </View>
          </View>
        </View>
        
        <View style={styles.featuredArrow}>
          <Feather name="arrow-up-right" size={18} color="#FFF" />
        </View>
      </Pressable>
    );
  };

  const renderCategoryChip = ({ key, label, icon }: typeof CATEGORIES[0]) => {
    const isActive = selectedCategory === key;
    return (
      <Pressable
        key={key}
        style={[
          styles.categoryChip,
          {
            backgroundColor: isActive ? theme.primary : theme.backgroundSecondary,
            borderColor: isActive ? theme.primary : theme.border,
          },
        ]}
        onPress={() => setSelectedCategory(key)}
      >
        <Feather
          name={icon as any}
          size={16}
          color={isActive ? "#FFF" : theme.textSecondary}
        />
        <ThemedText
          style={[
            styles.categoryChipText,
            { color: isActive ? "#FFF" : theme.text },
          ]}
        >
          {label}
        </ThemedText>
      </Pressable>
    );
  };

  const renderEmpty = () => (
    <EmptyState
      image={require("../../assets/images/empty-events.png")}
      title="No Events Found"
      description={
        selectedCategory !== "all"
          ? `No ${CATEGORIES.find((c) => c.key === selectedCategory)?.label || ""} events available`
          : "Check back soon for exciting new events"
      }
    />
  );

  const renderLoading = () => (
    <View style={styles.loadingContainer}>
      <EventCardSkeleton />
      <EventCardSkeleton />
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent, 
          { 
            paddingTop: topPadding,
            maxWidth: containerMaxWidth,
            alignSelf: responsive.isDesktop ? "center" : undefined,
            width: responsive.isDesktop ? "100%" : undefined,
          }
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={theme.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.locationRow}>
            <View style={styles.locationInfo}>
              <View style={styles.locationLabel}>
                <Feather name="map-pin" size={12} color={theme.primary} />
                <ThemedText style={[styles.locationLabelText, { color: theme.textSecondary }]}>
                  Events near you
                </ThemedText>
              </View>
              <ThemedText style={[styles.locationCity, { color: theme.text }]}>
                All Locations
              </ThemedText>
            </View>
            <Pressable style={[styles.notificationBtn, { backgroundColor: theme.backgroundSecondary }]}>
              <Feather name="bell" size={20} color={theme.primary} />
            </Pressable>
          </View>

          <View style={[styles.searchContainer, { backgroundColor: theme.backgroundSecondary }]}>
            <Feather name="search" size={18} color={theme.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: theme.text }]}
              placeholder="Search events"
              placeholderTextColor={theme.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery("")}>
                <Feather name="x" size={18} color={theme.textSecondary} />
              </Pressable>
            ) : (
              <View style={[styles.filterBtn, { backgroundColor: theme.backgroundTertiary }]}>
                <Feather name="sliders" size={16} color={theme.text} />
              </View>
            )}
          </View>
        </View>

        {upcomingEvents.length > 0 && !searchQuery && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
                Upcoming Events
              </ThemedText>
            </View>
            <FlatList
              horizontal
              data={upcomingEvents}
              renderItem={renderUpcomingCard}
              keyExtractor={(item) => `upcoming-${item.id}`}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.upcomingList}
            />
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
              Top Picks 🔥
            </ThemedText>
            <Pressable>
              <ThemedText style={[styles.viewAllText, { color: theme.primary }]}>
                View All
              </ThemedText>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesContainer}
          >
            {CATEGORIES.map(renderCategoryChip)}
          </ScrollView>
        </View>

        <View style={styles.featuredSection}>
          {isLoading ? (
            renderLoading()
          ) : filteredEvents.length === 0 ? (
            renderEmpty()
          ) : (
            filteredEvents.map((event) => (
              <View key={event.id} style={styles.featuredCardWrapper}>
                {renderFeaturedCard({ item: event })}
              </View>
            ))
          )}
        </View>

        <View style={{ height: 100 + (role === "ADMIN" ? 60 : 0) }} />
      </ScrollView>

      {role === "ADMIN" && (
        <Pressable
          style={[styles.fab, { backgroundColor: theme.primary }]}
          onPress={handleCreateEvent}
          testID="button-create-event"
        >
          <Feather name="plus" size={24} color="#FFF" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  loadingContainer: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  locationRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  locationInfo: {},
  locationLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  locationLabelText: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  locationCity: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  notificationBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#F1F3F5",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.xl,
    gap: Spacing.sm,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: Spacing.xs,
  },
  filterBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  section: {
    marginTop: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: "700",
  },
  upcomingList: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  upcomingCard: {
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    marginRight: Spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#F1F3F5",
  },
  upcomingImage: {
    width: "100%",
    height: 100,
    backgroundColor: "#E5E5E5",
    alignItems: "center",
    justifyContent: "center",
  },
  upcomingContent: {
    padding: Spacing.md,
  },
  upcomingDate: {
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  upcomingTitle: {
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18,
    marginBottom: 6,
  },
  upcomingLocation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
  },
  upcomingLocationText: {
    fontSize: 11,
    flex: 1,
  },
  upcomingPriceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  upcomingPrice: {
    fontSize: 16,
    fontWeight: "800",
  },
  categoriesContainer: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    gap: 6,
    marginRight: Spacing.sm,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: "600",
  },
  featuredSection: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
  },
  featuredCardWrapper: {
    marginBottom: Spacing.lg,
  },
  featuredCard: {
    height: 220,
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: "#F1F3F5",
  },
  featuredImage: {
    width: "100%",
    height: "100%",
    backgroundColor: "#E5E5E5",
  },
  featuredGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  availabilityBadge: {
    position: "absolute",
    top: Spacing.md,
    right: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  availabilityText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  featuredDateBadgeTop: {
    position: "absolute",
    top: Spacing.md,
    left: Spacing.md,
  },
  featuredDateBadgeInner: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  featuredDateMonth: {
    fontSize: 9,
    fontWeight: "700",
    color: "#666",
    letterSpacing: 0.5,
  },
  featuredDateDay: {
    fontSize: 20,
    fontWeight: "800",
    color: "#000",
    lineHeight: 22,
  },
  featuredContent: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.lg,
  },
  featuredMeta: {
    gap: Spacing.xs,
  },
  featuredMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  featuredDateBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    alignSelf: "flex-start",
    marginBottom: Spacing.xs,
  },
  featuredDateText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
  featuredTitle: {
    color: "#FFF",
    fontSize: 20,
    fontWeight: "800",
    marginBottom: Spacing.xs,
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  featuredLocation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  featuredLocationText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  featuredFooter: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
  },
  featuredPrice: {
    color: "#FFF",
    fontSize: 22,
    fontWeight: "800",
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  featuredArrow: {
    position: "absolute",
    top: Spacing.md,
    right: Spacing.md,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  fab: {
    position: "absolute",
    right: Spacing.xl,
    bottom: 100,
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
});
