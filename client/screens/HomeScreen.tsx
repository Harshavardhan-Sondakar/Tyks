import React, { useMemo } from "react";
import { 
  View, 
  StyleSheet, 
  ScrollView, 
  Pressable, 
  Image,
  Platform,
  Text,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { useResponsive } from "@/hooks/useResponsive";
import { Spacing, BorderRadius } from "@/constants/theme";
import { storage } from "@/lib/storage";
import { Event } from "@/types";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const CATEGORY_FILTERS = [
  { id: "all", label: "All", icon: "grid" },
  { id: "concert", label: "Concert", icon: "music" },
  { id: "club_party", label: "Club Party", icon: "disc" },
  { id: "festival", label: "Festival", icon: "sun" },
  { id: "comedy", label: "Comedy", icon: "smile" },
  { id: "sports", label: "Sports", icon: "activity" },
  { id: "theater", label: "Theater", icon: "film" },
  { id: "conference", label: "Conference", icon: "briefcase" },
];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme, isDark } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const responsive = useResponsive();

  const { data: events = [] } = useQuery({
    queryKey: ["events"],
    queryFn: () => storage.getEvents(),
  });

  const now = new Date();
  
  const upcomingEvents = useMemo(() => 
    events
      .filter((event) => {
        const eventDate = new Date(event.date);
        return eventDate >= now && event.isPublished;
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 10),
    [events, now]
  );

  const topPicksEvents = useMemo(() => 
    upcomingEvents
      .sort((a, b) => (b.soldTickets / b.totalTickets) - (a.soldTickets / a.totalTickets))
      .slice(0, 5),
    [upcomingEvents]
  );

  const handleEventPress = (event: Event) => {
    navigation.navigate("EventDetail", { eventId: event.id });
  };

  const getCategoryGradient = (category?: string): [string, string] => {
    const gradients: Record<string, [string, string]> = {
      concert: ["#FF6B6B", "#FF8E53"],
      club_party: ["#FF6B6B", "#FF8E53"],
      festival: ["#FF6B6B", "#FF8E53"],
      sports: ["#4ECDC4", "#44A08D"],
      comedy: ["#A8E6CF", "#3BB78F"],
      theater: ["#A8E6CF", "#3BB78F"],
      conference: ["#4ECDC4", "#44A08D"],
      default: ["#FF6B6B", "#FF8E53"],
    };
    return gradients[category || "default"] || gradients.default;
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString("en-US", { day: "numeric", month: "short" });
    } catch {
      return dateStr;
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Platform.OS === "web" ? Spacing.lg : headerHeight - 40,
            paddingBottom: insets.bottom + 100,
          }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, { paddingHorizontal: responsive.horizontalPadding }]}>
          <View style={styles.headerTop}>
            <View>
              <Text style={[styles.headerDate, { color: theme.textSecondary }]}>
                📅 {new Date().toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
              </Text>
              <Text style={[styles.headerTitle, { color: theme.text }]}>
                All Locations
              </Text>
            </View>
            <Pressable style={[styles.notificationButton, { backgroundColor: isDark ? "#374151" : "#F3F4F6" }]}>
              <Feather name="bell" size={20} color={theme.text} />
            </Pressable>
          </View>
          
          <Pressable style={[styles.searchBar, { backgroundColor: isDark ? "#374151" : "#F3F4F6" }]}>
            <Feather name="search" size={20} color={theme.textSecondary} />
            <Text style={[styles.searchBarText, { color: theme.textSecondary }]}>Search events</Text>
            <Feather name="sliders" size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        {/* Upcoming Events */}
        <View style={{ marginTop: Spacing.xl }}>
          <View style={[styles.sectionHeader, { paddingHorizontal: responsive.horizontalPadding }]}>
            <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
              Upcoming Events
            </ThemedText>
          </View>
          
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.upcomingRow, { paddingLeft: responsive.horizontalPadding }]}
          >
            {upcomingEvents.slice(0, 3).map((event) => {
              const gradient = getCategoryGradient(event.category);
              
              return (
                <Pressable
                  key={event.id}
                  style={[styles.upcomingCard, { backgroundColor: theme.cardBackground }]}
                  onPress={() => handleEventPress(event)}
                >
                  <View style={styles.upcomingImageContainer}>
                    {event.imageUrl ? (
                      <Image
                        source={{ uri: event.imageUrl }}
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
                        <Feather name="calendar" size={40} color="rgba(255,255,255,0.5)" />
                      </LinearGradient>
                    )}
                  </View>
                  
                  <View style={styles.upcomingContent}>
                    <ThemedText style={[styles.upcomingDate, { color: theme.textSecondary }]}>
                      {formatDate(event.date)}
                    </ThemedText>
                    <ThemedText style={[styles.upcomingTitle, { color: theme.text }]} numberOfLines={2}>
                      {event.title}
                    </ThemedText>
                    <ThemedText style={[styles.upcomingLocation, { color: theme.textSecondary }]} numberOfLines={1}>
                      📍 {event.location}
                    </ThemedText>
                    <ThemedText style={[styles.upcomingPrice, { color: theme.text }]}>
                      {event.currency === "INR" ? "₹" : "$"}{event.price.toLocaleString()}
                    </ThemedText>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Top Picks */}
        <View style={{ marginTop: Spacing["3xl"] }}>
          <View style={[styles.sectionHeader, { paddingHorizontal: responsive.horizontalPadding }]}>
            <View style={styles.sectionTitleRow}>
              <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
                Top Picks 🔥
              </ThemedText>
            </View>
            <Pressable onPress={() => navigation.navigate("MainTabs")}>
              <ThemedText style={[styles.sectionLink, { color: theme.primary }]}>
                View All
              </ThemedText>
            </Pressable>
          </View>
          
          {/* Category Filters */}
          <View style={{ paddingHorizontal: responsive.horizontalPadding, marginTop: Spacing.md }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryFilters}
            >
              <Pressable style={[styles.categoryFilterActive, { backgroundColor: theme.text }]}>
                <ThemedText style={[styles.categoryFilterTextActive, { color: theme.backgroundRoot }]}>
                  All
                </ThemedText>
              </Pressable>
              {CATEGORY_FILTERS.slice(1).map((filter) => (
                <Pressable
                  key={filter.id}
                  style={[styles.categoryFilter, { backgroundColor: isDark ? "#374151" : "#F3F4F6" }]}
                  onPress={() => navigation.navigate("MainTabs")}
                >
                  <Feather name={filter.icon as any} size={14} color={theme.textSecondary} />
                  <ThemedText style={[styles.categoryFilterText, { color: theme.text }]}>
                    {filter.label}
                  </ThemedText>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          
          {/* Top Pick Cards */}
          <View style={{ paddingHorizontal: responsive.horizontalPadding, marginTop: Spacing.lg, gap: Spacing.md }}>
            {topPicksEvents.slice(0, 3).map((event) => {
              const gradient = getCategoryGradient(event.category);
              const eventDate = new Date(event.date);
              
              return (
                <Pressable
                  key={event.id}
                  style={[styles.topPickCard, { backgroundColor: theme.cardBackground }]}
                  onPress={() => handleEventPress(event)}
                >
                  <View style={styles.topPickDateBadge}>
                    <Text style={styles.topPickMonth}>
                      {eventDate.toLocaleDateString("en-US", { month: "short" }).toUpperCase()}
                    </Text>
                    <Text style={styles.topPickDay}>
                      {eventDate.getDate()}
                    </Text>
                  </View>
                  
                  <View style={styles.topPickImageContainer}>
                    {event.imageUrl ? (
                      <Image
                        source={{ uri: event.imageUrl }}
                        style={styles.topPickImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <LinearGradient
                        colors={gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.topPickImage}
                      >
                        <Feather name="star" size={48} color="rgba(255,255,255,0.5)" />
                      </LinearGradient>
                    )}
                    <View style={styles.topPickLikeButton}>
                      <Feather name="heart" size={16} color="#FFF" />
                    </View>
                  </View>
                  
                  <View style={styles.topPickContent}>
                    <ThemedText style={[styles.topPickTitle, { color: theme.text }]} numberOfLines={2}>
                      {event.title}
                    </ThemedText>
                    <ThemedText style={[styles.topPickLocation, { color: theme.textSecondary }]} numberOfLines={1}>
                      📍 {event.location}
                    </ThemedText>
                    <View style={styles.topPickFooter}>
                      <ThemedText style={[styles.topPickPrice, { color: theme.text }]}>
                        {event.currency === "INR" ? "₹" : "$"}{event.price.toLocaleString()}
                      </ThemedText>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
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
  header: {
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  headerDate: {
    fontSize: 12,
    fontWeight: "400",
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
  },
  searchBarText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "400",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  sectionLink: {
    fontSize: 14,
    fontWeight: "600",
  },
  upcomingRow: {
    paddingRight: Spacing.xl,
    gap: Spacing.md,
  },
  upcomingCard: {
    width: 160,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  upcomingImageContainer: {
    width: "100%",
    height: 160,
  },
  upcomingImage: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  upcomingContent: {
    padding: Spacing.md,
    gap: 4,
  },
  upcomingDate: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  upcomingTitle: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
  },
  upcomingLocation: {
    fontSize: 11,
    fontWeight: "400",
  },
  upcomingPrice: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 4,
  },
  categoryFilters: {
    gap: Spacing.sm,
  },
  categoryFilterActive: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
  },
  categoryFilterTextActive: {
    fontSize: 13,
    fontWeight: "600",
  },
  categoryFilter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
  },
  categoryFilterText: {
    fontSize: 13,
    fontWeight: "500",
  },
  topPickCard: {
    flexDirection: "row",
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  topPickDateBadge: {
    width: 50,
    height: 60,
    borderRadius: BorderRadius.sm,
    backgroundColor: "#FF6B6B",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  topPickMonth: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFFFFF",
    textTransform: "uppercase",
  },
  topPickDay: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  topPickImageContainer: {
    width: 110,
    height: 110,
    borderRadius: BorderRadius.md,
    overflow: "hidden",
    position: "relative",
  },
  topPickImage: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  topPickLikeButton: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  topPickContent: {
    flex: 1,
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  topPickTitle: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
  },
  topPickLocation: {
    fontSize: 12,
    fontWeight: "400",
    marginTop: 4,
  },
  topPickFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  topPickPrice: {
    fontSize: 18,
    fontWeight: "700",
  },
});
