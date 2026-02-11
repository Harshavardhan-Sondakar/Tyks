import React, { useEffect } from "react";
import { View, StyleSheet, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute, useNavigation, RouteProp, CommonActions } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { Spacing, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type RouteParams = RouteProp<RootStackParamList, "PaymentSuccess">;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PaymentSuccessScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const route = useRoute<RouteParams>();
  const navigation = useNavigation<NavigationProp>();
  const { user } = useAuth();

  const { ticketId, eventId } = route.params;

  useEffect(() => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, []);

  const handleViewTicket = () => {
    navigation.dispatch(
      CommonActions.reset({
        index: 1,
        routes: [
          { name: "MainTabs" },
          { name: "TicketDetail", params: { ticketId } },
        ],
      })
    );
  };

  const handleBackToEvents = () => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: "MainTabs" }],
      })
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <View style={[styles.content, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + Spacing.xl }]}>
        <Animated.View entering={FadeInDown.delay(100).springify()} style={styles.iconContainer}>
          <View style={[styles.successCircle, { backgroundColor: isDark ? "#1A3D1A" : "#E8F5E9" }]}>
            <View style={[styles.successCircleInner, { backgroundColor: isDark ? "#2E5A2E" : "#C8E6C9" }]}>
              <Feather name="check" size={48} color="#00C853" />
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(200).springify()} style={styles.textSection}>
          <ThemedText style={styles.title}>Payment Successful!</ThemedText>
          <ThemedText style={[styles.subtitle, { color: theme.textSecondary }]}>
            Your ticket has been confirmed and a confirmation email has been sent to {user?.email}
          </ThemedText>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(300).springify()} style={[styles.infoCard, { backgroundColor: isDark ? "#1A1A1A" : "#F5F5F5", borderColor: theme.border }]}>
          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: isDark ? "#2A2A2A" : "#E5E5E5" }]}>
              <Feather name="mail" size={18} color={theme.text} />
            </View>
            <View style={styles.infoContent}>
              <ThemedText style={styles.infoLabel}>Confirmation Email</ThemedText>
              <ThemedText style={[styles.infoValue, { color: theme.textSecondary }]}>
                Sent to {user?.email}
              </ThemedText>
            </View>
          </View>
          
          <View style={[styles.infoDivider, { backgroundColor: theme.border }]} />
          
          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: isDark ? "#2A2A2A" : "#E5E5E5" }]}>
              <Feather name="smartphone" size={18} color={theme.text} />
            </View>
            <View style={styles.infoContent}>
              <ThemedText style={styles.infoLabel}>QR Ticket</ThemedText>
              <ThemedText style={[styles.infoValue, { color: theme.textSecondary }]}>
                Show at venue for entry
              </ThemedText>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(400).springify()} style={styles.buttonSection}>
          <Button onPress={handleViewTicket} style={styles.primaryButton}>
            View My Ticket
          </Button>
          <Button onPress={handleBackToEvents} variant="outline" style={styles.secondaryButton}>
            Browse More Events
          </Button>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    justifyContent: "center",
    alignItems: "center",
  },
  iconContainer: {
    marginBottom: Spacing["3xl"],
  },
  successCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: "center",
    justifyContent: "center",
  },
  successCircleInner: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  textSection: {
    alignItems: "center",
    marginBottom: Spacing["2xl"],
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: Spacing.md,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
    paddingHorizontal: Spacing.lg,
  },
  infoCard: {
    width: "100%",
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    marginBottom: Spacing["2xl"],
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 15,
    fontWeight: "500",
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 13,
  },
  infoDivider: {
    height: 1,
    marginVertical: Spacing.md,
  },
  buttonSection: {
    width: "100%",
    gap: Spacing.md,
  },
  primaryButton: {
    width: "100%",
  },
  secondaryButton: {
    width: "100%",
  },
});
