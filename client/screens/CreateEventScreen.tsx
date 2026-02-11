import React, { useState, useEffect } from "react";
import { View, StyleSheet, TextInput, ScrollView, Pressable, Alert, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { Spacing, BorderRadius } from "@/constants/theme";
import { storage } from "@/lib/storage";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type RouteParams = RouteProp<RootStackParamList, "CreateEvent">;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface ShowTime {
  id: string;
  date: string;
  time: string;
  capacity: string;
}

interface TicketTier {
  id: string;
  name: string;
  price: string;
  description: string;
}

export default function CreateEventScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { user, accessToken } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteParams>();
  const queryClient = useQueryClient();

  const eventId = route.params?.eventId;
  const isEditing = !!eventId;

  const { data: existingEvent } = useQuery({
    queryKey: ["event", eventId],
    queryFn: () => (eventId ? storage.getEvent(eventId) : null),
    enabled: isEditing,
  });

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [venue, setVenue] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [price, setPrice] = useState("");
  const [totalTickets, setTotalTickets] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  
  const [useMultiShow, setUseMultiShow] = useState(false);
  const [showTimes, setShowTimes] = useState<ShowTime[]>([]);
  const [ticketTiers, setTicketTiers] = useState<TicketTier[]>([]);

  useEffect(() => {
    if (existingEvent) {
      setTitle(existingEvent.title);
      setDescription(existingEvent.description);
      setLocation(existingEvent.location);
      setVenue(existingEvent.venue);
      setDate(existingEvent.date);
      setTime(existingEvent.time);
      setPrice(existingEvent.price.toString());
      setTotalTickets(existingEvent.totalTickets.toString());
      setIsPublished(existingEvent.isPublished);
      
      if (existingEvent.schedules && existingEvent.schedules.length > 0) {
        setUseMultiShow(true);
        setShowTimes(existingEvent.schedules.map((s: any) => ({
          id: s.id,
          date: s.date,
          time: s.startTime,
          capacity: s.capacity?.toString() || "100",
        })));
      }
      
      if (existingEvent.ticketTypes && existingEvent.ticketTypes.length > 0) {
        setTicketTiers(existingEvent.ticketTypes.map((t: any) => ({
          id: t.id,
          name: t.name,
          price: t.price.toString(),
          description: t.description || "",
        })));
      }
    }
  }, [existingEvent]);

  const addShowTime = () => {
    const newShow: ShowTime = {
      id: `show-${Date.now()}`,
      date: date || new Date().toISOString().split("T")[0],
      time: "18:00",
      capacity: "100",
    };
    setShowTimes([...showTimes, newShow]);
  };

  const removeShowTime = (id: string) => {
    setShowTimes(showTimes.filter((s) => s.id !== id));
  };

  const updateShowTime = (id: string, field: keyof ShowTime, value: string) => {
    setShowTimes(showTimes.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
  };

  const addTicketTier = () => {
    const tierNames = ["VIP", "Premium", "General", "Early Bird", "Student"];
    const usedNames = ticketTiers.map((t) => t.name);
    const nextName = tierNames.find((n) => !usedNames.includes(n)) || `Tier ${ticketTiers.length + 1}`;
    
    const newTier: TicketTier = {
      id: `tier-${Date.now()}`,
      name: nextName,
      price: price || "500",
      description: "",
    };
    setTicketTiers([...ticketTiers, newTier]);
  };

  const removeTicketTier = (id: string) => {
    setTicketTiers(ticketTiers.filter((t) => t.id !== id));
  };

  const updateTicketTier = (id: string, field: keyof TicketTier, value: string) => {
    setTicketTiers(ticketTiers.map((t) => (t.id === id ? { ...t, [field]: value } : t)));
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const eventData: any = {
        title,
        description,
        location,
        venue,
        date: useMultiShow && showTimes.length > 0 ? showTimes[0].date : date,
        time: useMultiShow && showTimes.length > 0 ? showTimes[0].time : time,
        price: ticketTiers.length > 0 
          ? Math.min(...ticketTiers.map((t) => parseFloat(t.price) || 0))
          : parseFloat(price) || 0,
        totalTickets: parseInt(totalTickets) || 100,
        isPublished,
        createdBy: user?.id || "admin",
        currency: "INR",
      };

      if (useMultiShow && showTimes.length > 0) {
        eventData.schedules = showTimes.map((s) => ({
          date: s.date,
          startTime: s.time,
          endTime: s.time,
          capacity: parseInt(s.capacity) || 100,
        }));
      }

      if (ticketTiers.length > 0) {
        eventData.ticketTypes = ticketTiers.map((t, index) => ({
          name: t.name,
          price: parseFloat(t.price) || 0,
          description: t.description,
          sortOrder: index,
        }));
      }

      if (!accessToken) throw new Error("Not authenticated");
      
      if (isEditing && eventId) {
        return storage.updateEvent(accessToken, eventId, eventData);
      }
      return storage.createEvent(accessToken, eventData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      navigation.goBack();
    },
    onError: () => {
      Alert.alert("Error", "Failed to save event");
    },
  });

  const handleSave = () => {
    if (!title.trim() || !venue.trim()) {
      Alert.alert("Missing Info", "Please fill in the required fields");
      return;
    }
    if (!useMultiShow && !date.trim()) {
      Alert.alert("Missing Info", "Please enter a date for the event");
      return;
    }
    if (useMultiShow && showTimes.length === 0) {
      Alert.alert("Missing Info", "Please add at least one show time");
      return;
    }
    createMutation.mutate();
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <KeyboardAwareScrollViewCompat
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          { paddingTop: Spacing.xl, paddingBottom: insets.bottom + Spacing.xl },
        ]}
      >
        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <ThemedText type="h4" style={styles.cardTitle}>
            Event Details
          </ThemedText>

          <View style={styles.field}>
            <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
              Event Title *
            </ThemedText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g., Music Festival 2025"
              placeholderTextColor={theme.textSecondary}
              testID="input-title"
            />
          </View>

          <View style={styles.field}>
            <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
              Description
            </ThemedText>
            <TextInput
              style={[styles.input, styles.textArea, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
              value={description}
              onChangeText={setDescription}
              placeholder="Tell attendees about your event..."
              placeholderTextColor={theme.textSecondary}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              testID="input-description"
            />
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <ThemedText type="h4" style={styles.cardTitle}>
            Location
          </ThemedText>

          <View style={styles.field}>
            <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
              Venue *
            </ThemedText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
              value={venue}
              onChangeText={setVenue}
              placeholder="e.g., Central Stadium"
              placeholderTextColor={theme.textSecondary}
              testID="input-venue"
            />
          </View>

          <View style={styles.field}>
            <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
              City/Location
            </ThemedText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
              value={location}
              onChangeText={setLocation}
              placeholder="e.g., Bangalore, Karnataka"
              placeholderTextColor={theme.textSecondary}
              testID="input-location"
            />
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.cardHeader}>
            <ThemedText type="h4" style={styles.cardTitle}>
              Schedule
            </ThemedText>
            <View style={styles.toggleRow}>
              <ThemedText style={{ fontSize: 13, color: theme.textSecondary }}>
                Multiple shows
              </ThemedText>
              <Pressable
                style={[
                  styles.toggle,
                  { backgroundColor: useMultiShow ? theme.success : theme.backgroundSecondary },
                ]}
                onPress={() => setUseMultiShow(!useMultiShow)}
              >
                <View
                  style={[
                    styles.toggleKnob,
                    useMultiShow && styles.toggleKnobActive,
                  ]}
                />
              </Pressable>
            </View>
          </View>

          {!useMultiShow ? (
            <View style={styles.row}>
              <View style={[styles.field, styles.halfField]}>
                <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                  Date * (YYYY-MM-DD)
                </ThemedText>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
                  value={date}
                  onChangeText={setDate}
                  placeholder="2025-03-15"
                  placeholderTextColor={theme.textSecondary}
                  testID="input-date"
                />
              </View>
              <View style={[styles.field, styles.halfField]}>
                <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                  Time
                </ThemedText>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
                  value={time}
                  onChangeText={setTime}
                  placeholder="18:00"
                  placeholderTextColor={theme.textSecondary}
                  testID="input-time"
                />
              </View>
            </View>
          ) : (
            <View>
              {showTimes.map((show, index) => (
                <View key={show.id} style={[styles.showTimeCard, { backgroundColor: theme.backgroundSecondary }]}>
                  <View style={styles.showTimeHeader}>
                    <ThemedText style={{ fontWeight: "600" }}>Show {index + 1}</ThemedText>
                    <Pressable onPress={() => removeShowTime(show.id)}>
                      <Feather name="x" size={20} color={theme.error} />
                    </Pressable>
                  </View>
                  <View style={styles.row}>
                    <View style={[styles.field, { flex: 2 }]}>
                      <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                        Date
                      </ThemedText>
                      <TextInput
                        style={[styles.input, { backgroundColor: theme.cardBackground, color: theme.text }]}
                        value={show.date}
                        onChangeText={(v) => updateShowTime(show.id, "date", v)}
                        placeholder="2025-03-15"
                        placeholderTextColor={theme.textSecondary}
                      />
                    </View>
                    <View style={[styles.field, { flex: 1 }]}>
                      <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                        Time
                      </ThemedText>
                      <TextInput
                        style={[styles.input, { backgroundColor: theme.cardBackground, color: theme.text }]}
                        value={show.time}
                        onChangeText={(v) => updateShowTime(show.id, "time", v)}
                        placeholder="18:00"
                        placeholderTextColor={theme.textSecondary}
                      />
                    </View>
                    <View style={[styles.field, { flex: 1 }]}>
                      <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                        Seats
                      </ThemedText>
                      <TextInput
                        style={[styles.input, { backgroundColor: theme.cardBackground, color: theme.text }]}
                        value={show.capacity}
                        onChangeText={(v) => updateShowTime(show.id, "capacity", v)}
                        placeholder="100"
                        placeholderTextColor={theme.textSecondary}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>
                </View>
              ))}
              <Pressable
                style={[styles.addButton, { borderColor: theme.border }]}
                onPress={addShowTime}
              >
                <Feather name="plus" size={18} color={theme.text} />
                <ThemedText style={{ marginLeft: Spacing.sm }}>Add Show Time</ThemedText>
              </Pressable>
            </View>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.cardHeader}>
            <ThemedText type="h4" style={styles.cardTitle}>
              Ticket Pricing
            </ThemedText>
          </View>

          {ticketTiers.length === 0 ? (
            <View style={styles.row}>
              <View style={[styles.field, styles.halfField]}>
                <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                  Price (INR)
                </ThemedText>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
                  value={price}
                  onChangeText={setPrice}
                  placeholder="500"
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="numeric"
                  testID="input-price"
                />
              </View>
              <View style={[styles.field, styles.halfField]}>
                <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                  Total Tickets
                </ThemedText>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
                  value={totalTickets}
                  onChangeText={setTotalTickets}
                  placeholder="1000"
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="numeric"
                  testID="input-total-tickets"
                />
              </View>
            </View>
          ) : (
            <View>
              {ticketTiers.map((tier, index) => (
                <View key={tier.id} style={[styles.tierCard, { backgroundColor: theme.backgroundSecondary }]}>
                  <View style={styles.showTimeHeader}>
                    <View style={[styles.tierBadge, { 
                      backgroundColor: tier.name === "VIP" ? "#FFD700" : 
                        tier.name === "Premium" ? "#C0C0C0" : theme.text 
                    }]}>
                      <ThemedText style={{ color: "#000", fontSize: 11, fontWeight: "700" }}>
                        {tier.name.toUpperCase()}
                      </ThemedText>
                    </View>
                    <Pressable onPress={() => removeTicketTier(tier.id)}>
                      <Feather name="x" size={20} color={theme.error} />
                    </Pressable>
                  </View>
                  <View style={styles.row}>
                    <View style={[styles.field, { flex: 1 }]}>
                      <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                        Name
                      </ThemedText>
                      <TextInput
                        style={[styles.input, { backgroundColor: theme.cardBackground, color: theme.text }]}
                        value={tier.name}
                        onChangeText={(v) => updateTicketTier(tier.id, "name", v)}
                        placeholder="VIP"
                        placeholderTextColor={theme.textSecondary}
                      />
                    </View>
                    <View style={[styles.field, { flex: 1 }]}>
                      <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                        Price (INR)
                      </ThemedText>
                      <TextInput
                        style={[styles.input, { backgroundColor: theme.cardBackground, color: theme.text }]}
                        value={tier.price}
                        onChangeText={(v) => updateTicketTier(tier.id, "price", v)}
                        placeholder="1000"
                        placeholderTextColor={theme.textSecondary}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>
                  <View style={styles.field}>
                    <ThemedText style={[styles.label, { color: theme.textSecondary }]}>
                      Description (optional)
                    </ThemedText>
                    <TextInput
                      style={[styles.input, { backgroundColor: theme.cardBackground, color: theme.text }]}
                      value={tier.description}
                      onChangeText={(v) => updateTicketTier(tier.id, "description", v)}
                      placeholder="Front row seating, meet & greet"
                      placeholderTextColor={theme.textSecondary}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}

          <Pressable
            style={[styles.addButton, { borderColor: theme.border }]}
            onPress={addTicketTier}
          >
            <Feather name="plus" size={18} color={theme.text} />
            <ThemedText style={{ marginLeft: Spacing.sm }}>
              {ticketTiers.length === 0 ? "Add Ticket Tiers (VIP, Premium, etc.)" : "Add Another Tier"}
            </ThemedText>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.toggleRow}>
            <ThemedText>Publish immediately</ThemedText>
            <Pressable
              style={[
                styles.toggle,
                { backgroundColor: isPublished ? theme.success : theme.backgroundSecondary },
              ]}
              onPress={() => setIsPublished(!isPublished)}
            >
              <View
                style={[
                  styles.toggleKnob,
                  isPublished && styles.toggleKnobActive,
                ]}
              />
            </Pressable>
          </View>
        </View>

        <Button
          onPress={handleSave}
          disabled={createMutation.isPending}
          style={styles.saveButton}
        >
          {createMutation.isPending
            ? "Saving..."
            : isEditing
            ? "Update Event"
            : "Create Event"}
        </Button>
      </KeyboardAwareScrollViewCompat>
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
  content: {
    paddingHorizontal: Spacing.lg,
  },
  card: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  cardTitle: {
    marginBottom: 0,
  },
  field: {
    marginBottom: Spacing.lg,
  },
  halfField: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  label: {
    fontSize: 13,
    marginBottom: Spacing.sm,
    fontWeight: "500",
  },
  input: {
    height: 48,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    fontSize: 16,
  },
  textArea: {
    height: 100,
    paddingTop: Spacing.md,
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.md,
  },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    padding: 2,
  },
  toggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#FFF",
  },
  toggleKnobActive: {
    transform: [{ translateX: 22 }],
  },
  saveButton: {
    marginTop: Spacing.md,
  },
  showTimeCard: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  showTimeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  tierCard: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  tierBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: BorderRadius.xs,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: BorderRadius.md,
    marginTop: Spacing.sm,
  },
});
