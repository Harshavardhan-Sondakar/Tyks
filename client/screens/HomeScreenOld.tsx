import React, { useMemo } from "react";
import { 
  View, 
  StyleSheet, 
  ScrollView, 
  Pressable, 
  Image,
  Platform,
  Dimensions,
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

const { width } = Dimensions.get("window");

const QUICK_ACTIONS = [
  { id: "scan", icon: "camera", label: "Scan Ticket", screen: "Scan" as keyof RootStackParamList },
  { id: "tickets", icon: "ticket", label: "My Tickets", screen: "Tickets" as keyof RootStackParamList },
  { id: "events", icon: "calendar", label: "Explore", screen: "MainTabs" as keyof RootStackParamList },
];

const CATEGORY_CHIPS = [
  { id: "concert", label: "Concerts", icon: "music", color: "#EC4899" },
  { id: "club_party", label: "Club", icon: "disc", color: "#F59E0B" },
  { id: "festival", label: "Festival", icon: "sun", color: "#F97316" },
  { id: "sports", label: "Sports", icon: "activity", color: "#06B6D4" },
  { id: "comedy", label: "Comedy", icon: "smile", color: "#10B981" },
  { id: "theater", label: "Theater", icon: "film", color: "#8B5CF6" },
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

  const featuredEvent = upcomingEvents[0];

  // Categorize events for carousels
  const trendingEvents = useMemo(() => 
    upcomingEvents
      .sort((a, b) => (b.soldTickets / b.totalTickets) - (a.soldTickets / a.totalTickets))
      .slice(0, 5),
    [upcomingEvents]
  );

  const concertsAndMusic = useMemo(() => 
    events.filter(e => 
      (e.category === "concert" || e.category === "club_party") && 
      new Date(e.date) >= now && 
      e.isPublished
    ).slice(0, 5),
    [events, now]
  );

  const sportsAndFestivals = useMemo(() => 
    events.filter(e => 
      (e.category === "sports" || e.category === "festival") && 
      new Date(e.date) >= now && 
      e.isPublished
    ).slice(0, 5),
    [events, now]
  );

  const handleEventPress = (event: Event) => {
    navigation.navigate("EventDetail", { eventId: event.id });
  };

  const handleQuickAction = (screen: keyof RootStackParamList) => {
    navigation.navigate(screen as any);
  };

  const getCategoryGradient = (category?: string): [string, string] => {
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
            paddingTop: Platform.OS === "web" ? Spacing["2xl"] : headerHeight,
            paddingBottom: insets.bottom + 100,
          }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Section */}
        <View style={styles.heroWrapper}>
          <LinearGradient
            colors={["#000000", "#1A1A1A", theme.backgroundRoot]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.heroGradient}
          />
          <View style={[styles.hero, { paddingHorizontal: responsive.horizontalPadding }]}>
            <View>
              <Text style={[styles.greeting, { color: "#9CA3AF" }]}>
                {getGreeting()}
              </Text>
              <Text style={[styles.heroTitle, { color: "#FFFFFF" }]}>
                Discover Events
              </Text>
              <Text style={[styles.heroSubtitle, { color: "#D1D5DB" }]}>
                Find amazing experiences near you
              </Text>
            </View>

            <View style={[styles.searchPill, { backgroundColor: "rgba(255,255,255,0.08)" }]}
            >
              <Feather name="search" size={18} color="#E5E7EB" />
              <Text style={styles.searchPillText}>Search events, artists, venues</Text>
            </View>
          </View>
        </View>

        {/* Featured Event */}
        {featuredEvent && (
          <View style={{ paddingHorizontal: responsive.horizontalPadding, marginTop: Spacing.xl }}>
            <View style={styles.sectionHeader}>
              <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
                Featured Event
              </ThemedText>
            </View>
            <ThemedText style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>Handpicked for you</ThemedText>
            
            <Pressable
              style={[styles.featuredCard, { backgroundColor: theme.cardBackground }]}
              onPress={() => handleEventPress(featuredEvent)}
            >
              {featuredEvent.imageUrl ? (
                <Image
                  source={{ uri: featuredEvent.imageUrl }}
                  style={styles.featuredImage}
                  resizeMode="cover"
                />
              ) : (
                <LinearGradient
                  colors={getCategoryGradient(featuredEvent.category)}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.featuredImage}
                >
                  <View style={styles.featuredIconContainer}>
                    <Feather name="star" size={48} color="rgba(255,255,255,0.3)" />
                  </View>
                </LinearGradient>
              )}
              
              <LinearGradient
                colors={["transparent", "rgba(0,0,0,0.95)"]}
                style={styles.featuredOverlay}
              >
                <View style={[styles.categoryBadge, { backgroundColor: theme.primary }]}>
                  <ThemedText style={styles.categoryBadgeText}>
                    {featuredEvent.category?.replace("_", " ").toUpperCase() || "EVENT"}
                  </ThemedText>
                </View>
                
                <View style={styles.featuredContent}>
                  <ThemedText style={styles.featuredTitle} numberOfLines={2}>
                    {featuredEvent.title}
                  </ThemedText>
                  
                  <View style={styles.featuredMeta}>
                    <View style={styles.featuredMetaItem}>
                      <Feather name="calendar" size={16} color="rgba(255,255,255,0.8)" />
                      <ThemedText style={styles.featuredMetaText}>
                        {formatDate(featuredEvent.date)}
                      </ThemedText>
                    </View>
                    <View style={styles.featuredMetaItem}>
                      <Feather name="map-pin" size={16} color="rgba(255,255,255,0.8)" />
                      <ThemedText style={styles.featuredMetaText} numberOfLines={1}>
                        {featuredEvent.location}
                      </ThemedText>
                    </View>
                  </View>
                  
                  <View style={styles.featuredFooter}>
                    <ThemedText style={styles.featuredPrice}>
                      {featuredEvent.currency === "INR" ? "₹" : "$"}{featuredEvent.price.toLocaleString()}
                    </ThemedText>
                    <View style={[styles.featuredButton, { backgroundColor: theme.primary }]}>
                      <ThemedText style={styles.featuredButtonText}>Get Tickets</ThemedText>
                      <Feather name="arrow-right" size={18} color="#FFF" />
                    </View>
                  </View>
                </View>
              </LinearGradient>
            </Pressable>
          </View>
        )}

        {/* Quick Actions */}
        <View style={{ paddingHorizontal: responsive.horizontalPadding, marginTop: Spacing["3xl"] }}>
          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
              Quick Actions
            </ThemedText>
          </View>
          
          <View style={styles.quickActionsGrid}>
            {QUICK_ACTIONS.map((action, index) => (
              <Pressable
                key={action.id}
                style={[
                  styles.quickActionCard,
                  { backgroundColor: theme.cardBackground },
                ]}
                onPress={() => handleQuickAction(action.screen)}
              >
                <LinearGradient
                  colors={[theme.primary + "20", theme.primary + "05"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.quickActionIcon}
                >
                  <Feather name={action.icon as any} size={24} color={theme.primary} />
                </LinearGradient>
                <ThemedText style={[styles.quickActionLabel, { color: theme.text }]}>
                  {action.label}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ paddingHorizontal: responsive.horizontalPadding, marginTop: Spacing.xl }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryChipsRow}
          >
            {CATEGORY_CHIPS.map((chip) => (
              <Pressable
                key={chip.id}
                style={[styles.categoryChip, { backgroundColor: isDark ? "#1F2937" : "#FFFFFF" }]}
                onPress={() => navigation.navigate("MainTabs")}
              >
                <View style={[styles.categoryChipIcon, { backgroundColor: chip.color + "22" }]}
                >
                  <Feather name={chip.icon as any} size={14} color={chip.color} />
                </View>
                <ThemedText style={[styles.categoryChipText, { color: theme.text }]}>
                  {chip.label}
                </ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Trending Events Carousel */}
        {trendingEvents.length > 0 && (
          <View style={{ marginTop: Spacing["3xl"] }}>
            <View style={[styles.sectionHeader, { paddingHorizontal: responsive.horizontalPadding }]}>
              <View style={styles.sectionTitleContainer}>
                <Feather name="trending-up" size={24} color={theme.primary} />
                <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
                  Trending Now
                </ThemedText>
              </View>
              <Pressable onPress={() => navigation.navigate("MainTabs")}>
                <ThemedText style={[styles.sectionLink, { color: theme.primary }]}>
                  View All
                </ThemedText>
              </Pressable>
            </View>
            
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.carouselContainer, { paddingLeft: responsive.horizontalPadding }]}
              decelerationRate="fast"
              snapToInterval={220 + Spacing.md}
            >
              {trendingEvents.map((event) => {
                const gradient = getCategoryGradient(event.category);
                const soldPercentage = (event.soldTickets / event.totalTickets) * 100;
                
                return (
                  <Pressable
                    key={event.id}
                    style={styles.carouselCard}
                    onPress={() => handleEventPress(event)}
                  >
                    <View style={styles.carouselImageContainer}>
                      {event.imageUrl ? (
                        <Image
                          source={{ uri: event.imageUrl }}
                          style={styles.carouselImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <LinearGradient
                          colors={gradient}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.carouselImage}
                        >
                          <Feather name="zap" size={32} color="rgba(255,255,255,0.4)" />
                        </LinearGradient>
                      )}
                      
                      {/* Trending Badge */}
                      <View style={styles.trendingBadge}>
                        <Feather name="trending-up" size={12} color="#FFF" />
                        <ThemedText style={styles.trendingBadgeText}>
                          {Math.round(soldPercentage)}% sold
                        </ThemedText>
                      </View>
                      
                      <LinearGradient
                        colors={["transparent", "rgba(0,0,0,0.7)"]}
                        style={styles.carouselGradient}
                      />
                    </View>
                    
                    <View style={[styles.carouselContent, { backgroundColor: theme.cardBackground }]}>
                      <View style={styles.carouselDateRow}>
                        <View style={[styles.carouselDateBadge, { backgroundColor: theme.primary }]}>
                          <ThemedText style={styles.carouselDateText}>
                            {formatDate(event.date)}
                          </ThemedText>
                        </View>
                        <ThemedText style={[styles.carouselPrice, { color: theme.primary }]}>
                          {event.currency === "INR" ? "₹" : "$"}{event.price.toLocaleString()}
                        </ThemedText>
                      </View>
                      
                      <ThemedText style={[styles.carouselTitle, { color: theme.text }]} numberOfLines={2}>
                        {event.title}
                      </ThemedText>
                      
                      <View style={styles.carouselLocation}>
                        <Feather name="map-pin" size={12} color={theme.textSecondary} />
                        <ThemedText style={[styles.carouselLocationText, { color: theme.textSecondary }]} numberOfLines={1}>
                          {event.location}
                        </ThemedText>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Music & Concerts Carousel */}
        {concertsAndMusic.length > 0 && (
          <View style={{ marginTop: Spacing["3xl"] }}>
            <View style={[styles.sectionHeader, { paddingHorizontal: responsive.horizontalPadding }]}>
              <View style={styles.sectionTitleContainer}>
                <Feather name="music" size={24} color="#EC4899" />
                <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
                  Music & Concerts
                </ThemedText>
              </View>
              <Pressable onPress={() => navigation.navigate("MainTabs")}>
                <ThemedText style={[styles.sectionLink, { color: theme.primary }]}>
                  View All
                </ThemedText>
              </Pressable>
            </View>
            
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.carouselContainer, { paddingLeft: responsive.horizontalPadding }]}
              decelerationRate="fast"
              snapToInterval={220 + Spacing.md}
            >
              {concertsAndMusic.map((event) => {
                const gradient = getCategoryGradient(event.category);
                
                return (
                  <Pressable
                    key={event.id}
                    style={styles.carouselCard}
                    onPress={() => handleEventPress(event)}
                  >
                    <View style={styles.carouselImageContainer}>
                      {event.imageUrl ? (
                        <Image
                          source={{ uri: event.imageUrl }}
                          style={styles.carouselImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <LinearGradient
                          colors={gradient}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.carouselImage}
                        >
                          <Feather name="music" size={32} color="rgba(255,255,255,0.4)" />
                        </LinearGradient>
                      )}
                      
                      <LinearGradient
                        colors={["transparent", "rgba(0,0,0,0.7)"]}
                        style={styles.carouselGradient}
                      />
                    </View>
                    
                    <View style={[styles.carouselContent, { backgroundColor: theme.cardBackground }]}>
                      <View style={styles.carouselDateRow}>
                        <View style={[styles.carouselDateBadge, { backgroundColor: "#EC4899" }]}>
                          <ThemedText style={styles.carouselDateText}>
                            {formatDate(event.date)}
                          </ThemedText>
                        </View>
                        <ThemedText style={[styles.carouselPrice, { color: theme.text }]}>
                          {event.currency === "INR" ? "₹" : "$"}{event.price.toLocaleString()}
                        </ThemedText>
                      </View>
                      
                      <ThemedText style={[styles.carouselTitle, { color: theme.text }]} numberOfLines={2}>
                        {event.title}
                      </ThemedText>
                      
                      <View style={styles.carouselLocation}>
                        <Feather name="map-pin" size={12} color={theme.textSecondary} />
                        <ThemedText style={[styles.carouselLocationText, { color: theme.textSecondary }]} numberOfLines={1}>
                          {event.location}
                        </ThemedText>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Sports & Festivals Carousel */}
        {sportsAndFestivals.length > 0 && (
          <View style={{ marginTop: Spacing["3xl"], marginBottom: Spacing.xl }}>
            <View style={[styles.sectionHeader, { paddingHorizontal: responsive.horizontalPadding }]}>
              <View style={styles.sectionTitleContainer}>
                <Feather name="activity" size={24} color="#F59E0B" />
                <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
                  Sports & Festivals
                </ThemedText>
              </View>
              <Pressable onPress={() => navigation.navigate("MainTabs")}>
                <ThemedText style={[styles.sectionLink, { color: theme.primary }]}>
                  View All
                </ThemedText>
              </Pressable>
            </View>
            
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.carouselContainer, { paddingLeft: responsive.horizontalPadding }]}
              decelerationRate="fast"
              snapToInterval={220 + Spacing.md}
            >
              {sportsAndFestivals.map((event) => {
                const gradient = getCategoryGradient(event.category);
                
                return (
                  <Pressable
                    key={event.id}
                    style={styles.carouselCard}
                    onPress={() => handleEventPress(event)}
                  >
                    <View style={styles.carouselImageContainer}>
                      {event.imageUrl ? (
                        <Image
                          source={{ uri: event.imageUrl }}
                          style={styles.carouselImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <LinearGradient
                          colors={gradient}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.carouselImage}
                        >
                          <Feather name="star" size={32} color="rgba(255,255,255,0.4)" />
                        </LinearGradient>
                      )}
                      
                      <LinearGradient
                        colors={["transparent", "rgba(0,0,0,0.7)"]}
                        style={styles.carouselGradient}
                      />
                    </View>
                    
                    <View style={[styles.carouselContent, { backgroundColor: theme.cardBackground }]}>
                      <View style={styles.carouselDateRow}>
                        <View style={[styles.carouselDateBadge, { backgroundColor: "#F59E0B" }]}>
                          <ThemedText style={styles.carouselDateText}>
                            {formatDate(event.date)}
                          </ThemedText>
                        </View>
                        <ThemedText style={[styles.carouselPrice, { color: theme.text }]}>
                          {event.currency === "INR" ? "₹" : "$"}{event.price.toLocaleString()}
                        </ThemedText>
                      </View>
                      
                      <ThemedText style={[styles.carouselTitle, { color: theme.text }]} numberOfLines={2}>
                        {event.title}
                      </ThemedText>
                      
                      <View style={styles.carouselLocation}>
                        <Feather name="map-pin" size={12} color={theme.textSecondary} />
                        <ThemedText style={[styles.carouselLocationText, { color: theme.textSecondary }]} numberOfLines={1}>
                          {event.location}
                        </ThemedText>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}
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
  heroWrapper: {
    position: "relative",
    overflow: "hidden",
  },
  heroGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  hero: {
    paddingTop: Spacing.xl,
    paddingBottom: Spacing["2xl"],
    marginBottom: Spacing.md,
  },
  greeting: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginBottom: 2,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
    letterSpacing: -1,
    marginBottom: 4,
    lineHeight: 38,
  },
  heroSubtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  },
  searchPill: {
    marginTop: Spacing.lg,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  searchPillText: {
    color: "#E5E7EB",
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  notificationBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#F1F3F5",
  },
  notificationDot: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  sectionTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
    letterSpacing: -0.5,
  },
  sectionSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: -Spacing.sm,
    marginBottom: Spacing.md,
  },
  sectionLink: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  featuredCard: {
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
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
    height: 320,
    alignItems: "center",
    justifyContent: "center",
  },
  featuredIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  featuredOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 250,
    padding: Spacing.xl,
    justifyContent: "flex-end",
  },
  categoryBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.md,
  },
  categoryBadgeText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
  },
  featuredContent: {
    gap: Spacing.sm,
  },
  featuredTitle: {
    fontSize: 24,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
    color: "#FFF",
    letterSpacing: -0.5,
  },
  featuredMeta: {
    flexDirection: "row",
    gap: Spacing.lg,
  },
  featuredMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  featuredMetaText: {
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
    fontFamily: "Inter_400Regular",
  },
  featuredFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: Spacing.sm,
  },
  featuredPrice: {
    fontSize: 26,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
    color: "#FFF",
  },
  featuredButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    borderRadius: BorderRadius.xl,
  },
  featuredButtonText: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    color: "#FFF",
  },
  quickActionsGrid: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  quickActionCard: {
    flex: 1,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
    gap: Spacing.sm,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    borderWidth: 1,
    borderColor: "#F1F3F5",
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionLabel: {
    fontSize: 12,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  categoryChipsRow: {
    paddingRight: Spacing.xl,
    gap: Spacing.sm,
  },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: "#F1F3F5",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  categoryChipIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryChipText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  eventsRow: {
    paddingRight: Spacing.xl,
    gap: Spacing.md,
  },
  upcomingCard: {
    width: 180,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F1F3F5",
  },
  upcomingImage: {
    width: "100%",
    height: 120,
    backgroundColor: "#F3F4F6",
  },
  upcomingContent: {
    padding: Spacing.md,
  },
  dateBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.xs,
    marginBottom: Spacing.sm,
  },
  dateBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  upcomingTitle: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Poppins_600SemiBold",
    marginBottom: Spacing.xs,
    lineHeight: 20,
  },
  upcomingMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: Spacing.sm,
  },
  upcomingLocation: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  upcomingPrice: {
    fontSize: 17,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
  },
  eventsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
  },
  eventCard: {
    width: (width - Spacing.xl * 3) / 2,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#F1F3F5",
  },
  eventImage: {
    width: "100%",
    height: 120,
    alignItems: "center",
    justifyContent: "center",
  },
  eventContent: {
    padding: Spacing.md,
  },
  eventDateBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.xs,
    marginBottom: Spacing.sm,
  },
  eventDateText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  eventTitle: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Poppins_600SemiBold",
    marginBottom: Spacing.xs,
    lineHeight: 20,
  },
  eventLocation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: Spacing.sm,
  },
  eventLocationText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  eventPrice: {
    fontSize: 16,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
  },
  // Carousel Styles
  carouselContainer: {
    paddingRight: Spacing.xl,
    gap: Spacing.md,
  },
  carouselCard: {
    width: 220,
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    marginRight: Spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  carouselImageContainer: {
    width: "100%",
    height: 140,
    position: "relative",
  },
  carouselImage: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  carouselGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "50%",
  },
  trendingBadge: {
    position: "absolute",
    top: Spacing.sm,
    right: Spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.7)",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  trendingBadgeText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  carouselContent: {
    padding: Spacing.md,
  },
  carouselDateRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  carouselDateBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.xs,
  },
  carouselDateText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  carouselPrice: {
    fontSize: 18,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
  },
  carouselTitle: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Poppins_600SemiBold",
    lineHeight: 20,
    marginBottom: Spacing.xs,
  },
  carouselLocation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  carouselLocationText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
});
