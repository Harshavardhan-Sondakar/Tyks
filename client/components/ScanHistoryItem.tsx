import React from "react";
import { View, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { CheckIn } from "@/types";

interface ScanHistoryItemProps {
  checkIn: CheckIn;
  ticketHolder?: string;
  eventTitle?: string;
}

export function ScanHistoryItem({ checkIn, ticketHolder, eventTitle }: ScanHistoryItemProps) {
  const { theme } = useTheme();

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusColor = () => {
    switch (checkIn.status) {
      case "SUCCESS":
        return theme.success;
      case "DUPLICATE":
        return theme.error;
      case "INVALID":
        return theme.warning;
      default:
        return theme.textSecondary;
    }
  };

  const getStatusIcon = (): keyof typeof Feather.glyphMap => {
    switch (checkIn.status) {
      case "SUCCESS":
        return "check-circle";
      case "DUPLICATE":
        return "alert-circle";
      case "INVALID":
        return "x-circle";
      default:
        return "help-circle";
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.cardBackground }]}>
      <View style={[styles.statusIcon, { backgroundColor: getStatusColor() }]}>
        <Feather name={getStatusIcon()} size={20} color="#FFF" />
      </View>

      <View style={styles.content}>
        <ThemedText type="h4" numberOfLines={1}>
          {ticketHolder || "Attendee"}
        </ThemedText>
        <ThemedText style={[styles.eventTitle, { color: theme.textSecondary }]} numberOfLines={1}>
          {eventTitle || "Event"}
        </ThemedText>
        <View style={styles.metaRow}>
          <ThemedText style={[styles.ticketId, { color: theme.textSecondary }]}>
            #{checkIn.ticketId.slice(-6).toUpperCase()}
          </ThemedText>
          {checkIn.gateName ? (
            <View style={styles.gateBadge}>
              <ThemedText style={[styles.gateText, { color: theme.textSecondary }]}>
                {checkIn.gateName}
              </ThemedText>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.timeContainer}>
        <ThemedText style={[styles.time, { color: theme.textSecondary }]}>
          {formatTime(checkIn.scanTime)}
        </ThemedText>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor() }]}>
          <ThemedText style={styles.statusText}>
            {checkIn.status}
          </ThemedText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  statusIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  content: {
    flex: 1,
  },
  eventTitle: {
    fontSize: 12,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: Spacing.xs,
    gap: Spacing.sm,
  },
  ticketId: {
    fontSize: 11,
    fontFamily: "monospace",
  },
  gateBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 1,
    borderRadius: BorderRadius.xs,
    backgroundColor: "rgba(0,0,0,0.05)",
  },
  gateText: {
    fontSize: 10,
  },
  timeContainer: {
    alignItems: "flex-end",
  },
  time: {
    fontSize: 12,
    marginBottom: Spacing.xs,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
  },
  statusText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#FFF",
    letterSpacing: 0.5,
  },
});
