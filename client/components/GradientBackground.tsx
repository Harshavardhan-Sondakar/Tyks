import React from "react";
import { StyleSheet, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/hooks/useTheme";

interface GradientBackgroundProps {
  style?: ViewStyle;
  colors?: string[];
  children?: React.ReactNode;
}

export function GradientBackground({ style, colors, children }: GradientBackgroundProps) {
  const { theme } = useTheme();
  
  const gradientColors = colors || [theme.gradientStart, theme.gradientEnd];

  return (
    <LinearGradient
      colors={gradientColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.gradient, style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
});
