import React, { useState, useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, Platform, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { TicketTypeSelector } from "@/components/TicketTypeSelector";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { Spacing, BorderRadius } from "@/constants/theme";
import { storage } from "@/lib/storage";
import { RootStackParamList, TicketSelection } from "@/navigation/RootStackNavigator";

type RouteParams = RouteProp<RootStackParamList, "Payment">;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

type PaymentMethod = "card" | "upi" | "wallet";

interface TicketQuantity {
  ticketTypeId: string;
  quantity: number;
}

export default function PaymentScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const { accessToken } = useAuth();
  const route = useRoute<RouteParams>();
  const navigation = useNavigation<NavigationProp>();
  const queryClient = useQueryClient();
  
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("card");
  const [isProcessing, setIsProcessing] = useState(false);
  const [ticketQuantities, setTicketQuantities] = useState<TicketQuantity[]>([]);
  const [showPayment, setShowPayment] = useState(false);

  const { eventId, scheduleId, ticketSelections: initialSelections, total: initialTotal } = route.params;
  
  // Check if we need to show ticket selection first
  const needsTicketSelection = !initialSelections || initialSelections.length === 0;

  const { data: event } = useQuery({
    queryKey: ["event", eventId],
    queryFn: () => storage.getEvent(eventId),
  });

  // Get ticket types from event
  const ticketTypes = useMemo(() => {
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

  // Calculate ticket selections from quantities
  const ticketSelections: TicketSelection[] = useMemo(() => {
    // If we have ticket quantities (from selection screen), use them
    if (ticketQuantities.length > 0) {
      return ticketQuantities.map((q) => {
        const ticketType = ticketTypes.find((t) => t.id === q.ticketTypeId);
        return {
          ticketTypeId: q.ticketTypeId,
          quantity: q.quantity,
          price: ticketType?.price || 0,
          name: ticketType?.name || "Ticket",
        };
      });
    }
    // Otherwise use initial selections (coming from direct navigation)
    return initialSelections || [];
  }, [ticketQuantities, ticketTypes, initialSelections]);

  const total = useMemo(() => {
    return ticketSelections.reduce((sum, selection) => {
      return sum + (selection.price * selection.quantity);
    }, 0);
  }, [ticketSelections]);

  const handleQuantityChange = (ticketTypeId: string, quantity: number) => {
    if (Platform.OS !== "web") {
      Haptics.selectionAsync();
    }
    setTicketQuantities((prev) => {
      const existing = prev.find((q) => q.ticketTypeId === ticketTypeId);
      if (existing) {
        if (quantity === 0) {
          return prev.filter((q) => q.ticketTypeId !== ticketTypeId);
        }
        return prev.map((q) =>
          q.ticketTypeId === ticketTypeId ? { ...q, quantity } : q
        );
      }
      if (quantity > 0) {
        return [...prev, { ticketTypeId, quantity }];
      }
      return prev;
    });
  };

  const handleContinueToPayment = () => {
    if (ticketQuantities.length === 0) {
      Alert.alert("Select Tickets", "Please select at least one ticket to continue.");
      return;
    }
    setShowPayment(true);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const totalQuantity = ticketSelections.reduce((sum, t) => sum + t.quantity, 0);

  const purchaseMutation = useMutation({
    mutationFn: async () => {
      if (!accessToken) throw new Error("Not logged in");
      const tickets = [];
      for (const selection of ticketSelections) {
        for (let i = 0; i < selection.quantity; i++) {
          const ticket = await storage.purchaseTicket(
            accessToken, 
            eventId, 
            {
              scheduleId: scheduleId && scheduleId !== "default" ? scheduleId : undefined,
              ticketTypeId: selection.ticketTypeId !== "default" ? selection.ticketTypeId : undefined,
              paymentMethod: selectedMethod,
            }
          );
          tickets.push(ticket);
        }
      }
      if (tickets.length === 0) {
        throw new Error("No tickets were purchased");
      }
      return tickets;
    },
    onSuccess: (tickets) => {
      setIsProcessing(false);
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      navigation.replace("PaymentSuccess", { 
        ticketId: tickets[0].id,
        eventId: eventId,
      });
    },
    onError: (error: any) => {
      setIsProcessing(false);
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert("Payment Failed", error.message || "Please try again.");
    },
  });

  const handlePayment = () => {
    setIsProcessing(true);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    purchaseMutation.mutate();
  };

  if (!event) {
    return (
      <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
        <ThemedText>Loading...</ThemedText>
      </View>
    );
  }

  const currency = event.currency || "INR";
  const currencySymbol = currency === "INR" ? "\u20B9" : "$";
  const serviceFee = Math.round(total * 0.05);
  const grandTotal = total + serviceFee;

  // If we need ticket selection and haven't shown payment yet, show ticket selection screen
  if (needsTicketSelection && !showPayment) {
    return (
      <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 60, paddingBottom: 140 }]}
        >
          <View style={styles.header}>
            <ThemedText style={styles.headerTitle}>Select Tickets</ThemedText>
            <ThemedText style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              Choose your tickets for {event.title}
            </ThemedText>
          </View>

          <View style={styles.section}>
            <TicketTypeSelector
              ticketTypes={ticketTypes}
              quantities={ticketQuantities}
              onQuantityChange={handleQuantityChange}
              currency={currency}
            />
          </View>
        </ScrollView>

        {/* Footer */}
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
              <ThemedText style={[styles.footerLabel, { color: theme.textSecondary }]}>
                {totalQuantity > 0 ? `${totalQuantity} Ticket${totalQuantity > 1 ? "s" : ""}` : "Select tickets"}
              </ThemedText>
              <ThemedText style={styles.footerPrice}>
                {currencySymbol}{total.toLocaleString()}
              </ThemedText>
            </View>
            <Button
              onPress={handleContinueToPayment}
              disabled={totalQuantity === 0}
              style={styles.continueButton}
            >
              Continue to Payment
            </Button>
          </View>
        </View>
      </View>
    );
  }

  const paymentMethods: { id: PaymentMethod; name: string; icon: keyof typeof Feather.glyphMap; desc: string }[] = [
    { id: "card", name: "Credit/Debit Card", icon: "credit-card", desc: "Visa, Mastercard, etc." },
    { id: "upi", name: "UPI", icon: "smartphone", desc: "Google Pay, PhonePe, etc." },
    { id: "wallet", name: "Wallet", icon: "briefcase", desc: "Paytm, Amazon Pay, etc." },
  ];

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 60, paddingBottom: 140 }]}
      >
        <View style={styles.header}>
          <ThemedText style={styles.headerTitle}>Checkout</ThemedText>
          <ThemedText style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
            Complete your purchase securely
          </ThemedText>
        </View>

        <View style={[styles.orderSummary, { backgroundColor: isDark ? "#1A1A1A" : "#F5F5F5", borderColor: theme.border }]}>
          <ThemedText style={styles.sectionTitle}>Order Summary</ThemedText>
          
          <View style={styles.eventInfo}>
            <ThemedText style={styles.eventTitle}>{event.title}</ThemedText>
            <ThemedText style={[styles.eventMeta, { color: theme.textSecondary }]}>
              {event.venue}, {event.location}
            </ThemedText>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          {ticketSelections.map((selection, index) => (
            <View key={index} style={styles.priceRow}>
              <ThemedText style={{ color: theme.textSecondary }}>
                {selection.quantity}x {selection.name}
              </ThemedText>
              <ThemedText>{currencySymbol}{(selection.price * selection.quantity).toLocaleString()}</ThemedText>
            </View>
          ))}

          <View style={styles.priceRow}>
            <ThemedText style={{ color: theme.textSecondary }}>Service Fee</ThemedText>
            <ThemedText>{currencySymbol}{serviceFee.toLocaleString()}</ThemedText>
          </View>
          
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          
          <View style={styles.priceRow}>
            <ThemedText style={styles.totalLabel}>Total ({totalQuantity} tickets)</ThemedText>
            <ThemedText style={styles.totalAmount}>
              {currencySymbol}{grandTotal.toLocaleString()}
            </ThemedText>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Payment Method</ThemedText>
          <ThemedText style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            Select how you'd like to pay (Demo Mode)
          </ThemedText>

          <View style={styles.paymentMethods}>
            {paymentMethods.map((method) => (
              <Pressable
                key={method.id}
                style={[
                  styles.paymentMethod,
                  { 
                    backgroundColor: isDark ? "#1A1A1A" : "#FFFFFF", 
                    borderColor: selectedMethod === method.id ? theme.primary : theme.border,
                    borderWidth: selectedMethod === method.id ? 2 : 1,
                  },
                ]}
                onPress={() => setSelectedMethod(method.id)}
              >
                <View style={[styles.methodIcon, { backgroundColor: isDark ? "#2A2A2A" : "#F5F5F5" }]}>
                  <Feather name={method.icon} size={20} color={theme.text} />
                </View>
                <View style={styles.methodInfo}>
                  <ThemedText style={styles.methodName}>{method.name}</ThemedText>
                  <ThemedText style={[styles.methodDesc, { color: theme.textSecondary }]}>
                    {method.desc}
                  </ThemedText>
                </View>
                <View style={[
                  styles.radioOuter,
                  { borderColor: selectedMethod === method.id ? theme.primary : theme.border },
                ]}>
                  {selectedMethod === method.id ? (
                    <View style={[styles.radioInner, { backgroundColor: theme.primary }]} />
                  ) : null}
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={[styles.securityNote, { backgroundColor: isDark ? "#1A2E1A" : "#E8F5E9" }]}>
          <Feather name="shield" size={18} color="#00C853" />
          <ThemedText style={[styles.securityText, { color: isDark ? "#A5D6A7" : "#2E7D32" }]}>
            Your payment info is secured with 256-bit encryption
          </ThemedText>
        </View>

        <View style={[styles.demoNote, { backgroundColor: isDark ? "#2A2A2A" : "#FFF9E6", borderColor: isDark ? "#3A3A3A" : "#FFE082" }]}>
          <Feather name="info" size={16} color="#FF9500" />
          <ThemedText style={[styles.demoText, { color: theme.textSecondary }]}>
            Demo Mode: No real payment will be processed. A confirmation email will be logged to the console.
          </ThemedText>
        </View>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: theme.backgroundRoot, borderTopColor: theme.border, paddingBottom: insets.bottom + Spacing.lg }]}>
        <View style={styles.footerContent}>
          <View>
            <ThemedText style={[styles.footerLabel, { color: theme.textSecondary }]}>Total</ThemedText>
            <ThemedText style={styles.footerPrice}>
              {currencySymbol}{grandTotal.toLocaleString()}
            </ThemedText>
          </View>
          <Button
            onPress={handlePayment}
            disabled={isProcessing}
            style={styles.payButton}
          >
            {isProcessing ? "Processing..." : `Pay ${currencySymbol}${grandTotal.toLocaleString()}`}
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
    paddingHorizontal: Spacing.xl,
  },
  header: {
    marginBottom: Spacing.xl,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 15,
  },
  orderSummary: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: Spacing.md,
  },
  sectionSubtitle: {
    fontSize: 14,
    marginBottom: Spacing.lg,
  },
  eventInfo: {
    marginBottom: Spacing.md,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 4,
  },
  eventMeta: {
    fontSize: 14,
  },
  divider: {
    height: 1,
    marginVertical: Spacing.md,
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.sm,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: "700",
  },
  section: {
    marginBottom: Spacing.xl,
  },
  paymentMethods: {
    gap: Spacing.md,
  },
  paymentMethod: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    gap: Spacing.md,
  },
  methodIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  methodInfo: {
    flex: 1,
  },
  methodName: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  methodDesc: {
    fontSize: 13,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  securityNote: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  securityText: {
    flex: 1,
    fontSize: 14,
  },
  demoNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    gap: Spacing.md,
  },
  demoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
  },
  footerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.lg,
  },
  footerLabel: {
    fontSize: 13,
    marginBottom: 2,
  },
  footerPrice: {
    fontSize: 24,
    fontWeight: "700",
  },
  payButton: {
    minWidth: 180,
  },
  continueButton: {
    minWidth: 180,
    paddingHorizontal: Spacing.xl,
  },
  section: {
    marginBottom: Spacing.xl,
  },
});
