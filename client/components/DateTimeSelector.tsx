import React, { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable } from "react-native";
import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { EventSchedule } from "@/types";

interface DateTimeSelectorProps {
  schedules: EventSchedule[];
  selectedScheduleId: string | null;
  onSelectSchedule: (scheduleId: string) => void;
}

interface GroupedSchedule {
  date: string;
  dayName: string;
  dayNumber: number;
  monthName: string;
  times: EventSchedule[];
}

export function DateTimeSelector({
  schedules,
  selectedScheduleId,
  onSelectSchedule,
}: DateTimeSelectorProps) {
  const { theme, isDark } = useTheme();

  const groupedByDate = useMemo(() => {
    const groups: Record<string, GroupedSchedule> = {};
    
    const sortedSchedules = [...schedules].sort((a, b) => {
      const dateCompare = a.date.localeCompare(b.date);
      if (dateCompare !== 0) return dateCompare;
      return a.time.localeCompare(b.time);
    });

    sortedSchedules.forEach((schedule) => {
      if (!groups[schedule.date]) {
        const date = new Date(schedule.date);
        groups[schedule.date] = {
          date: schedule.date,
          dayName: date.toLocaleDateString("en-US", { weekday: "short" }),
          dayNumber: date.getDate(),
          monthName: date.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
          times: [],
        };
      }
      groups[schedule.date].times.push(schedule);
    });

    return Object.values(groups);
  }, [schedules]);

  const selectedSchedule = schedules.find((s) => s.id === selectedScheduleId);
  const selectedDate = selectedSchedule?.date;

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(":");
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  const getAvailabilityStatus = (schedule: EventSchedule) => {
    const available = schedule.totalSeats - schedule.soldSeats;
    const percentSold = (schedule.soldSeats / schedule.totalSeats) * 100;
    
    if (available <= 0) return { status: "sold_out", label: "Sold Out", color: "#DC2626" };
    if (percentSold >= 80) return { status: "almost_full", label: "Almost Full", color: "#F59E0B" };
    if (percentSold >= 50) return { status: "filling_fast", label: "Filling Fast", color: "#F59E0B" };
    return { status: "available", label: `${available} left`, color: "#10B981" };
  };

  if (schedules.length === 0) {
    return null;
  }

  if (schedules.length === 1) {
    const schedule = schedules[0];
    const date = new Date(schedule.date);
    return (
      <View style={styles.singleSchedule}>
        <View style={[styles.singleScheduleCard, { backgroundColor: isDark ? "#1A1A1A" : "#F5F5F5" }]}>
          <ThemedText style={styles.singleScheduleText}>
            {date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at {formatTime(schedule.time)}
          </ThemedText>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
        SELECT DATE & TIME
      </ThemedText>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.datesContainer}
      >
        {groupedByDate.map((group, index) => {
          const isSelected = selectedDate === group.date;
          const showMonthLabel = index === 0 || 
            groupedByDate[index - 1].monthName !== group.monthName;

          return (
            <View key={group.date} style={styles.dateGroup}>
              {showMonthLabel && (
                <ThemedText style={[styles.monthLabel, { color: theme.textSecondary }]}>
                  {group.monthName}
                </ThemedText>
              )}
              {!showMonthLabel && <View style={styles.monthPlaceholder} />}
              <Pressable
                style={[
                  styles.dateCard,
                  isSelected
                    ? { backgroundColor: isDark ? "#FFFFFF" : "#000000" }
                    : { backgroundColor: isDark ? "#2A2A2A" : "#F5F5F5" },
                ]}
                onPress={() => {
                  const firstTimeSlot = group.times[0];
                  if (firstTimeSlot) {
                    onSelectSchedule(firstTimeSlot.id);
                  }
                }}
              >
                <ThemedText
                  style={[
                    styles.dayNumber,
                    { color: isSelected ? (isDark ? "#000" : "#FFF") : theme.text },
                  ]}
                >
                  {group.dayNumber.toString().padStart(2, "0")}
                </ThemedText>
                <ThemedText
                  style={[
                    styles.dayName,
                    { color: isSelected ? (isDark ? "#333" : "#CCC") : theme.textSecondary },
                  ]}
                >
                  {group.dayName}
                </ThemedText>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      {selectedDate && (
        <View style={styles.timesSection}>
          <View style={styles.timesGrid}>
            {groupedByDate
              .find((g) => g.date === selectedDate)
              ?.times.map((schedule) => {
                const isTimeSelected = selectedScheduleId === schedule.id;
                const availability = getAvailabilityStatus(schedule);
                const isSoldOut = availability.status === "sold_out";

                return (
                  <Pressable
                    key={schedule.id}
                    disabled={isSoldOut}
                    style={[
                      styles.timeCard,
                      {
                        backgroundColor: isTimeSelected
                          ? isDark ? "#FFFFFF" : "#000000"
                          : isDark ? "#2A2A2A" : "#FFFFFF",
                        borderColor: isTimeSelected
                          ? "transparent"
                          : isDark ? "#3A3A3A" : "#E5E5E5",
                        opacity: isSoldOut ? 0.5 : 1,
                      },
                    ]}
                    onPress={() => onSelectSchedule(schedule.id)}
                  >
                    <ThemedText
                      style={[
                        styles.timeText,
                        { color: isTimeSelected ? (isDark ? "#000" : "#FFF") : theme.text },
                      ]}
                    >
                      {formatTime(schedule.time)}
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.availabilityText,
                        { color: isTimeSelected ? (isDark ? "#333" : "#CCC") : availability.color },
                      ]}
                    >
                      {availability.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
          </View>
        </View>
      )}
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
  datesContainer: {
    paddingRight: Spacing.lg,
    gap: Spacing.sm,
  },
  dateGroup: {
    alignItems: "center",
  },
  monthLabel: {
    fontSize: 11,
    fontWeight: "600",
    marginBottom: Spacing.xs,
  },
  monthPlaceholder: {
    height: 16,
    marginBottom: Spacing.xs,
  },
  dateCard: {
    width: 52,
    height: 64,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  dayNumber: {
    fontSize: 20,
    fontWeight: "700",
  },
  dayName: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 2,
  },
  singleSchedule: {
    marginBottom: Spacing.xl,
  },
  singleScheduleCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
  },
  singleScheduleText: {
    fontSize: 15,
    fontWeight: "500",
    textAlign: "center",
  },
  timesSection: {
    marginTop: Spacing.lg,
  },
  timesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  timeCard: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    minWidth: 100,
    alignItems: "center",
  },
  timeText: {
    fontSize: 14,
    fontWeight: "600",
  },
  availabilityText: {
    fontSize: 11,
    marginTop: 2,
  },
});
