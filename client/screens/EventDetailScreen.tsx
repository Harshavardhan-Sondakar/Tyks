import React, { useState, useMemo } from "react";
import { View, StyleSheet, ScrollView, Platform, Image, Pressable, Linking, Share } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { DateTimeSelector } from "@/components/DateTimeSelector";
import { useTheme } from "@/hooks/useTheme";
import { useResponsive, responsiveValue } from "@/hooks/useResponsive";
import { Spacing, BorderRadius } from "@/constants/theme";
import { storage } from "@/lib/storage";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { EventSchedule, TicketType } from "@/types";

type RouteParams = RouteProp<RootStackParamList, "EventDetail">;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function EventDetailScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme, isDark } = useTheme();
  const route = useRoute<RouteParams>();
  const navigation = useNavigation<NavigationProp>();
  const responsive = useResponsive();
  
  const containerMaxWidth = responsiveValue(responsive, { mobile: undefined, tablet: 700, desktop: 800, default: undefined });
  const imageHeight = responsiveValue(responsive, { mobile: 280, tablet: 350, desktop: 400, default: 280 });
  
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null);

  const { eventId } = route.params;

  const { data: event, isLoading } = useQuery({
    queryKey: ["event", eventId],
    queryFn: () => storage.getEvent(eventId),
  });

  const schedules: EventSchedule[] = useMemo(() => {
    if (!event?.schedules || event.schedules.length === 0) {
      return [{
        id: "default",
        eventId: event?.id || "",
        date: event?.date || "",
        time: event?.time || "",
        totalSeats: event?.totalTickets || 100,
        soldSeats: event?.soldTickets || 0,
        isActive: true,
        sortOrder: 0,
      }];
    }
    return event.schedules;
  }, [event]);

  const ticketTypes: TicketType[] = useMemo(() => {
    if (!event?.ticketTypes || event.ticketTypes.length === 0) {
      return [{
        id: "default",
        eventId: event?.id || "",
        name: "General Admission",
        price: event?.price || 0,
        currency: event?.currency || "INR",
        quantityTotal: event?.totalTickets || 100,
        quantitySold: event?.soldTickets || 0,
        maxPerOrder: 10,
        minPerOrder: 1,
        isActive: true,
        sortOrder: 0,
      }];
    }
    return event.ticketTypes;
  }, [event]);

  React.useEffect(() => {
    if (schedules.length > 0 && !selectedScheduleId) {
      const firstAvailable = schedules.find(
        (s) => s.totalSeats - s.soldSeats > 0
      );
      if (firstAvailable) {
        setSelectedScheduleId(firstAvailable.id);
      }
    }
  }, [schedules, selectedScheduleId]);

  const handleBuyTickets = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    // Navigate to ticket selection screen (using Payment screen with selection mode)
    navigation.navigate("Payment", {
      eventId,
      scheduleId: selectedScheduleId || schedules[0]?.id,
      ticketSelections: [],
      total: 0,
      // Add flag to show ticket selection first
      showTicketSelection: true,
    } as any);
  };

  if (isLoading || !event) {
    return (
      <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
        <View style={[styles.loadingContainer, { paddingTop: headerHeight + Spacing.xl }]}>
          <ThemedText style={{ color: theme.textSecondary }}>Loading...</ThemedText>
        </View>
      </View>
    );
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out ${event.title} at ${event.venue}!\n\nDate: ${formatDate(event.date)}\nPrice: ${currencySymbol}${event.price.toLocaleString()}`,
        title: event.title,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const handleGetDirections = () => {
    const address = encodeURIComponent(`${event.venue}, ${event.location}`);
    const url = Platform.select({
      ios: `maps://maps.apple.com/?q=${address}`,
      android: `geo:0,0?q=${address}`,
      default: `https://www.google.com/maps/search/?api=1&query=${address}`,
    });
    Linking.openURL(url);
  };

  const getCategoryInfo = (category?: string) => {
    const categories: Record<string, { icon: string; color: string; label: string }> = {
      concert: { icon: "music", color: "#EC4899", label: "Concert" },
      club_party: { icon: "disc", color: "#F59E0B", label: "Club Party" },
      festival: { icon: "sun", color: "#F97316", label: "Festival" },
      sports: { icon: "activity", color: "#06B6D4", label: "Sports" },
      comedy: { icon: "smile", color: "#10B981", label: "Comedy" },
      theater: { icon: "film", color: "#8B5CF6", label: "Theater" },
      conference: { icon: "briefcase", color: "#6366F1", label: "Conference" },
      default: { icon: "calendar", color: "#000000", label: "Event" },
    };
    return categories[category || "default"] || categories.default;
  };

  const availableTickets = event.totalTickets - event.soldTickets;
  const soldPercentage = (event.soldTickets / event.totalTickets) * 100;
  const categoryInfo = getCategoryInfo(event.category);

  const currency = event.currency || "INR";
  const currencySymbol = currency === "INR" ? "\u20B9" : "$";

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            maxWidth: containerMaxWidth,
            alignSelf: containerMaxWidth ? "center" : undefined,
            width: containerMaxWidth ? "100%" : undefined,
          }
        ]}
        scrollIndicatorInsets={{ bottom: insets.bottom + 100 }}
      >
        {/* Hero Section with Share Button */}
        <View style={[styles.heroSection, { height: imageHeight }]}>
          {event.imageUrl ? (
            <Image source={{ uri: event.imageUrl }} style={[styles.heroImage, { height: imageHeight }]} />
          ) : (
            <LinearGradient
              colors={[categoryInfo.color, categoryInfo.color + "CC"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.heroPlaceholder, { height: imageHeight }]}
            >
              <View style={[styles.iconCircle, { backgroundColor: "rgba(255,255,255,0.15)" }]}>
                <Feather name={categoryInfo.icon as any} size={56} color="rgba(255,255,255,0.6)" />
              </View>
            </LinearGradient>
          )}
          <LinearGradient
            colors={["transparent", "rgba(255,255,255,0.98)"]}
            style={styles.heroGradient}
          />
          
          {/* Action Buttons Overlay */}
          <View style={[styles.heroActions, { paddingTop: Platform.OS === "web" ? Spacing.xl : insets.top + Spacing.sm }]}>
            <Pressable 
              style={[styles.actionButton, { backgroundColor: "rgba(255,255,255,0.95)" }]}
              onPress={() => navigation.goBack()}
            >
              <Feather name="arrow-left" size={20} color="#000" />
            </Pressable>
            <Pressable 
              style={[styles.actionButton, { backgroundColor: "rgba(255,255,255,0.95)" }]}
              onPress={handleShare}
            >
              <Feather name="share-2" size={18} color="#000" />
            </Pressable>
          </View>
        </View>

        <View style={styles.content}>
          {/* Category Badge */}
          <View style={[styles.categoryBadge, { backgroundColor: categoryInfo.color + "20" }]}>
            <Feather name={categoryInfo.icon as any} size={14} color={categoryInfo.color} />
            <ThemedText style={[styles.categoryText, { color: categoryInfo.color }]}>
              {categoryInfo.label.toUpperCase()}
            </ThemedText>
          </View>

          {/* Title */}
          <ThemedText type="h1" style={styles.title}>
            {event.title}
          </ThemedText>

          {/* Date/Time Selector */}
          {schedules.length > 1 && (
            <>
              <DateTimeSelector
                schedules={schedules}
                selectedScheduleId={selectedScheduleId}
                onSelectSchedule={setSelectedScheduleId}
              />
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
            </>
          )}

          {/* Info Cards Grid */}
          <View style={styles.infoGrid}>
            {/* Date Card */}
            <View style={[styles.infoCard, { backgroundColor: theme.cardBackground }]}>
              <View style={[styles.infoIconContainer, { backgroundColor: "#000000" + "10" }]}>
                <Feather name="calendar" size={20} color="#000000" />
              </View>
              <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>Date</ThemedText>
              <ThemedText style={[styles.infoValue, { color: theme.text }]} numberOfLines={2}>
                {new Date(event.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </ThemedText>
            </View>

            {/* Time Card */}
            <View style={[styles.infoCard, { backgroundColor: theme.cardBackground }]}>
              <View style={[styles.infoIconContainer, { backgroundColor: "#000000" + "10" }]}>
                <Feather name="clock" size={20} color="#000000" />
              </View>
              <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>Time</ThemedText>
              <ThemedText style={[styles.infoValue, { color: theme.text }]}>
                {event.time}
              </ThemedText>
            </View>
          </View>

          {/* Venue Card */}
          <View style={[styles.venueCard, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.venueHeader}>
              <View style={[styles.venueIcon, { backgroundColor: "#000000" + "10" }]}>
                <Feather name="map-pin" size={22} color="#000000" />
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={[styles.venueLabel, { color: theme.textSecondary }]}>VENUE</ThemedText>
                <ThemedText style={[styles.venueName, { color: theme.text }]}>{event.venue}</ThemedText>
                <ThemedText style={[styles.venueAddress, { color: theme.textSecondary }]}>
                  {event.location}
                </ThemedText>
              </View>
            </View>
            <Pressable 
              style={[styles.directionsButton, { backgroundColor: theme.primary }]}
              onPress={handleGetDirections}
            >
              <Feather name="navigation" size={16} color="#FFF" />
              <ThemedText style={styles.directionsText}>Get Directions</ThemedText>
            </Pressable>
          </View>

          {/* Map Placeholder */}
          <Pressable 
            style={[styles.mapContainer, { backgroundColor: theme.backgroundSecondary }]}
            onPress={handleGetDirections}
          >
            <LinearGradient
              colors={["#E5E7EB", "#F3F4F6"]}
              style={styles.mapPlaceholder}
            >
              <View style={[styles.mapPin, { backgroundColor: theme.primary }]}>
                <Feather name="map-pin" size={24} color="#FFF" />
              </View>
              <ThemedText style={[styles.mapText, { color: theme.textSecondary }]}>
                Tap to view location on map
              </ThemedText>
            </LinearGradient>
          </Pressable>

          {/* About Section */}
          <View style={styles.section}>
            <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
              ABOUT THIS EVENT
            </ThemedText>
            <ThemedText style={[styles.description, { color: theme.textSecondary }]}>
              {event.description}
            </ThemedText>
          </View>

          <View style={{ height: 140 }} />
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: theme.backgroundRoot,
            borderTopColor: theme.border,
            paddingBottom: insets.bottom + Spacing.lg,
          },
        ]}
      >
        <View style={styles.footerContent}>
          <View style={{ flex: 1 }}>
            <ThemedText style={[styles.priceLabel, { color: theme.textSecondary }]}>
              Starting from
            </ThemedText>
            <ThemedText style={styles.totalPrice}>
              {currencySymbol}{event.price.toLocaleString()}
            </ThemedText>
          </View>
          <Button
            onPress={handleBuyTickets}
            disabled={availableTickets === 0}
            style={styles.buyButton}
          >
            {availableTickets === 0 ? "Sold Out" : "Buy Tickets"}
          </Button>
        </View>
      </View>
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
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroSection: {
    height: 280,
    position: "relative",
  },
  heroImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  heroPlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  heroGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 120,
  },
  heroActions: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  content: {
    paddingHorizontal: Spacing.xl,
    marginTop: -30,
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    gap: 6,
    marginBottom: Spacing.md,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  title: {
    marginBottom: Spacing.lg,
    fontSize: 28,
    lineHeight: 34,
  },
  infoGrid: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  infoCard: {
    flex: 1,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  infoIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.sm,
  },
  infoLabel: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
    fontWeight: "600",
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
  },
  venueCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
    marginBottom: Spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  venueHeader: {
    flexDirection: "row",
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  venueIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  venueLabel: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
    fontWeight: "600",
  },
  venueName: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 2,
  },
  venueAddress: {
    fontSize: 14,
    lineHeight: 20,
  },
  directionsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    gap: Spacing.sm,
  },
  directionsText: {
    color: "#FFF",
    fontSize: 15,
    fontWeight: "600",
  },
  mapContainer: {
    height: 180,
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    marginBottom: Spacing.xl,
  },
  mapPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
  },
  mapPin: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  mapText: {
    fontSize: 14,
    fontWeight: "500",
  },
  divider: {
    height: 1,
    marginVertical: Spacing.xl,
  },
  section: {
    marginBottom: Spacing["3xl"],
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: Spacing.lg,
  },
  description: {
    fontSize: 15,
    lineHeight: 24,
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  footerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.lg,
  },
  priceLabel: {
    fontSize: 13,
    marginBottom: 4,
  },
  totalPrice: {
    fontSize: 26,
    fontWeight: "700",
  },
  buyButton: {
    minWidth: 160,
    paddingHorizontal: Spacing.xl,
  },
});
