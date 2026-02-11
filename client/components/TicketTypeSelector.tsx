import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { TicketType } from "@/types";

interface TicketQuantity {
  ticketTypeId: string;
  quantity: number;
}

interface TicketTypeSelectorProps {
  ticketTypes: TicketType[];
  quantities: TicketQuantity[];
  onQuantityChange: (ticketTypeId: string, quantity: number) => void;
  currency: string;
}

export function TicketTypeSelector({
  ticketTypes,
  quantities,
  onQuantityChange,
  currency,
}: TicketTypeSelectorProps) {
  const { theme, isDark } = useTheme();

  const formatPrice = (price: number) => {
    const symbol = currency === "INR" ? "\u20B9" : "$";
    return `${symbol}${price.toLocaleString()}`;
  };

  const getQuantity = (ticketTypeId: string) => {
    return quantities.find((q) => q.ticketTypeId === ticketTypeId)?.quantity || 0;
  };

  const getAvailability = (ticketType: TicketType) => {
    const available = ticketType.quantityTotal - ticketType.quantitySold;
    if (available <= 0) return { available: 0, isSoldOut: true };
    return { available, isSoldOut: false };
  };

  if (ticketTypes.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
        SELECT TICKETS
      </ThemedText>

      <View style={styles.ticketList}>
        {ticketTypes.map((ticketType) => {
          const quantity = getQuantity(ticketType.id);
          const { available, isSoldOut } = getAvailability(ticketType);
          const maxAllowed = Math.min(ticketType.maxPerOrder, available);

          return (
            <View
              key={ticketType.id}
              style={[
                styles.ticketCard,
                {
                  backgroundColor: isDark ? "#1A1A1A" : "#FFFFFF",
                  borderColor: quantity > 0 ? theme.primary : isDark ? "#2A2A2A" : "#E5E5E5",
                  borderWidth: quantity > 0 ? 2 : 1,
                  opacity: isSoldOut ? 0.6 : 1,
                },
              ]}
            >
              <View style={styles.ticketInfo}>
                <View style={styles.ticketHeader}>
                  <ThemedText style={styles.ticketName}>{ticketType.name}</ThemedText>
                  <ThemedText style={styles.ticketPrice}>
                    {formatPrice(ticketType.price)}
                  </ThemedText>
                </View>

                {ticketType.description && (
                  <ThemedText
                    style={[styles.ticketDescription, { color: theme.textSecondary }]}
                    numberOfLines={2}
                  >
                    {ticketType.description}
                  </ThemedText>
                )}

                <View style={styles.ticketFooter}>
                  {isSoldOut ? (
                    <View style={styles.soldOutBadge}>
                      <ThemedText style={styles.soldOutText}>Sold Out</ThemedText>
                    </View>
                  ) : (
                    <ThemedText style={[styles.availableText, { color: theme.success }]}>
                      {available} available
                    </ThemedText>
                  )}

                  {!isSoldOut && (
                    <View style={styles.quantityControls}>
                      <Pressable
                        style={[
                          styles.quantityButton,
                          { backgroundColor: isDark ? "#2A2A2A" : "#F5F5F5" },
                        ]}
                        onPress={() => {
                          if (quantity > 0) {
                            onQuantityChange(ticketType.id, quantity - 1);
                          }
                        }}
                        disabled={quantity === 0}
                      >
                        <Feather
                          name="minus"
                          size={18}
                          color={quantity === 0 ? theme.textSecondary : theme.text}
                        />
                      </Pressable>

                      <ThemedText style={styles.quantityValue}>{quantity}</ThemedText>

                      <Pressable
                        style={[
                          styles.quantityButton,
                          { backgroundColor: isDark ? "#2A2A2A" : "#F5F5F5" },
                        ]}
                        onPress={() => {
                          if (quantity < maxAllowed) {
                            onQuantityChange(ticketType.id, quantity + 1);
                          }
                        }}
                        disabled={quantity >= maxAllowed}
                      >
                        <Feather
                          name="plus"
                          size={18}
                          color={quantity >= maxAllowed ? theme.textSecondary : theme.text}
                        />
                      </Pressable>
                    </View>
                  )}
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: Spacing.lg,
  },
  ticketList: {
    gap: Spacing.md,
  },
  ticketCard: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  ticketInfo: {
    flex: 1,
  },
  ticketHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.xs,
  },
  ticketName: {
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
    marginRight: Spacing.md,
  },
  ticketPrice: {
    fontSize: 18,
    fontWeight: "700",
  },
  ticketDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  ticketFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  availableText: {
    fontSize: 12,
    fontWeight: "500",
  },
  soldOutBadge: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.xs,
  },
  soldOutText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#DC2626",
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.lg,
  },
  quantityButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  quantityValue: {
    fontSize: 18,
    fontWeight: "600",
    minWidth: 30,
    textAlign: "center",
  },
});
