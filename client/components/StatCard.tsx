import React from "react";
import { View, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: keyof typeof Feather.glyphMap;
  gradientColors?: string[];
}

export function StatCard({ title, value, icon }: StatCardProps) {
  const { theme, isDark } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: isDark ? "#1A1A1A" : "#FFFFFF", borderColor: theme.border }]}>
      <View style={[styles.iconContainer, { backgroundColor: isDark ? "#2A2A2A" : "#F5F5F5" }]}>
        <Feather name={icon} size={20} color={theme.text} />
      </View>
      <ThemedText style={[styles.value, { color: theme.text }]}>{value}</ThemedText>
      <ThemedText style={[styles.title, { color: theme.textSecondary }]}>{title}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    minHeight: 110,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.md,
  },
  value: {
    fontSize: 26,
    fontWeight: "700",
    marginBottom: 2,
  },
  title: {
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
