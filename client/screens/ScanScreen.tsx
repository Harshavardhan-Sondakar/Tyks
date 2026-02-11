import React, { useState, useRef, useEffect } from "react";
import { View, StyleSheet, Platform, Pressable, Linking } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { CameraView, useCameraPermissions, BarcodeScanningResult } from "expo-camera";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from "react-native-reanimated";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { storage } from "@/lib/storage";

type ScanStatus = "scanning" | "success" | "duplicate" | "invalid";

export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();
  const { accessToken } = useAuth();
  const queryClient = useQueryClient();

  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [scanStatus, setScanStatus] = useState<ScanStatus>("scanning");
  const [lastResult, setLastResult] = useState<{
    status: string;
    message: string;
    ticketHolder?: string;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [todayScans, setTodayScans] = useState(0);
  const lastScannedRef = useRef<string>("");

  const scanLineY = useSharedValue(0);
  const feedbackOpacity = useSharedValue(0);

  useEffect(() => {
    scanLineY.value = withRepeat(
      withTiming(200, { duration: 2000, easing: Easing.linear }),
      -1,
      true
    );
  }, []);

  const scanLineSyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanLineY.value }],
  }));

  const feedbackStyle = useAnimatedStyle(() => ({
    opacity: feedbackOpacity.value,
  }));

  const checkInMutation = useMutation({
    mutationFn: async (qrToken: string) => {
      if (!accessToken) throw new Error("Not authenticated");
      return storage.checkInTicket(accessToken, qrToken);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });

      if (result.success) {
        setScanStatus("success");
        setLastResult({
          status: "SUCCESS",
          message: result.message,
          ticketHolder: "Attendee",
        });
        setTodayScans((prev) => prev + 1);
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      } else if (result.status === "DUPLICATE") {
        setScanStatus("duplicate");
        setLastResult({
          status: "DUPLICATE",
          message: result.message,
        });
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
      } else {
        setScanStatus("invalid");
        setLastResult({
          status: "INVALID",
          message: result.message,
        });
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      }

      feedbackOpacity.value = withSequence(
        withTiming(1, { duration: 200 }),
        withTiming(1, { duration: 1500 }),
        withTiming(0, { duration: 300 })
      );

      setTimeout(() => {
        setScanStatus("scanning");
        setLastResult(null);
        lastScannedRef.current = "";
        setIsProcessing(false);
      }, 2000);
    },
    onError: () => {
      setScanStatus("invalid");
      setLastResult({ status: "ERROR", message: "Scan failed" });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      setTimeout(() => {
        setScanStatus("scanning");
        setLastResult(null);
        lastScannedRef.current = "";
        setIsProcessing(false);
      }, 2000);
    },
  });

  const handleBarCodeScanned = (result: BarcodeScanningResult) => {
    if (isProcessing || result.data === lastScannedRef.current) return;

    setIsProcessing(true);
    lastScannedRef.current = result.data;
    checkInMutation.mutate(result.data);
  };

  const getFrameColor = () => {
    switch (scanStatus) {
      case "success":
        return theme.success;
      case "duplicate":
        return theme.error;
      case "invalid":
        return theme.warning;
      default:
        return theme.scannerGlow;
    }
  };

  if (!permission) {
    return <View style={[styles.container, { backgroundColor: "#000" }]} />;
  }

  if (!permission.granted) {
    if (permission.status === "denied" && !permission.canAskAgain) {
      return (
        <View style={[styles.container, styles.centered, { backgroundColor: "#000" }]}>
          <Feather name="camera-off" size={60} color="rgba(255,255,255,0.5)" />
          <ThemedText style={styles.permissionTitle}>Camera Access Required</ThemedText>
          <ThemedText style={styles.permissionText}>
            Camera permission is needed to scan tickets.
          </ThemedText>
          {Platform.OS !== "web" ? (
            <Button
              onPress={async () => {
                try {
                  await Linking.openSettings();
                } catch {}
              }}
              style={styles.permissionButton}
            >
              Open Settings
            </Button>
          ) : null}
        </View>
      );
    }

    return (
      <View style={[styles.container, styles.centered, { backgroundColor: "#000" }]}>
        <Feather name="camera" size={60} color="rgba(255,255,255,0.5)" />
        <ThemedText style={styles.permissionTitle}>Enable Camera</ThemedText>
        <ThemedText style={styles.permissionText}>
          We need camera access to scan ticket QR codes
        </ThemedText>
        <Button onPress={requestPermission} style={styles.permissionButton}>
          Enable Camera
        </Button>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: "#000" }]}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{
          barcodeTypes: ["qr"],
        }}
        onBarcodeScanned={scanStatus === "scanning" ? handleBarCodeScanned : undefined}
      />

      <View style={styles.overlay}>
        <View style={[styles.headerBar, { paddingTop: headerHeight }]}>
          <View style={styles.roleBadge}>
            <Feather name="shield" size={14} color="#FFF" />
            <ThemedText style={styles.roleText}>Scanner</ThemedText>
          </View>
          <Pressable
            style={[styles.torchButton, torch && styles.torchActive]}
            onPress={() => setTorch(!torch)}
          >
            <Feather name={torch ? "zap" : "zap-off"} size={20} color="#FFF" />
          </Pressable>
        </View>

        <View style={styles.scanArea}>
          <View style={[styles.scanFrame, { shadowColor: getFrameColor() }]}>
            <View style={[styles.corner, styles.topLeft, { borderColor: getFrameColor() }]} />
            <View style={[styles.corner, styles.topRight, { borderColor: getFrameColor() }]} />
            <View style={[styles.corner, styles.bottomLeft, { borderColor: getFrameColor() }]} />
            <View style={[styles.corner, styles.bottomRight, { borderColor: getFrameColor() }]} />

            {scanStatus === "scanning" ? (
              <Animated.View style={[styles.scanLine, { backgroundColor: getFrameColor() }, scanLineSyle]} />
            ) : null}
          </View>

          <Animated.View style={[styles.feedbackContainer, feedbackStyle]}>
            {lastResult ? (
              <View
                style={[
                  styles.feedbackCard,
                  { backgroundColor: scanStatus === "success" ? theme.success : scanStatus === "duplicate" ? theme.error : theme.warning },
                ]}
              >
                <Feather
                  name={scanStatus === "success" ? "check-circle" : scanStatus === "duplicate" ? "alert-circle" : "x-circle"}
                  size={32}
                  color="#FFF"
                />
                <ThemedText style={styles.feedbackTitle}>
                  {scanStatus === "success" ? "Entry Granted" : scanStatus === "duplicate" ? "Already Scanned" : "Invalid Ticket"}
                </ThemedText>
                <ThemedText style={styles.feedbackMessage}>{lastResult.message}</ThemedText>
              </View>
            ) : null}
          </Animated.View>
        </View>

        <View style={[styles.statsBar, { paddingBottom: tabBarHeight + Spacing.lg }]}>
          <View style={styles.statItem}>
            <ThemedText style={styles.statValue}>{todayScans}</ThemedText>
            <ThemedText style={styles.statLabel}>Scans Today</ThemedText>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing["2xl"],
  },
  permissionTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFF",
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  permissionText: {
    fontSize: 15,
    color: "rgba(255,255,255,0.6)",
    textAlign: "center",
    marginBottom: Spacing.xl,
  },
  permissionButton: {
    minWidth: 180,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "space-between",
  },
  headerBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
  },
  roleText: {
    color: "#FFF",
    fontSize: 13,
    fontWeight: "600",
  },
  torchButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  torchActive: {
    backgroundColor: "rgba(255,184,0,0.8)",
  },
  scanArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scanFrame: {
    width: 250,
    height: 250,
    position: "relative",
    ...Shadows.glow,
  },
  corner: {
    position: "absolute",
    width: 40,
    height: 40,
    borderWidth: 4,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: BorderRadius.md,
  },
  topRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: BorderRadius.md,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: BorderRadius.md,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: BorderRadius.md,
  },
  scanLine: {
    position: "absolute",
    left: 10,
    right: 10,
    height: 2,
    borderRadius: 1,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
  },
  feedbackContainer: {
    position: "absolute",
    top: 280,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  feedbackCard: {
    alignItems: "center",
    paddingHorizontal: Spacing["2xl"],
    paddingVertical: Spacing.xl,
    borderRadius: BorderRadius.lg,
    minWidth: 200,
  },
  feedbackTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
    marginTop: Spacing.sm,
  },
  feedbackMessage: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    marginTop: Spacing.xs,
  },
  statsBar: {
    flexDirection: "row",
    justifyContent: "center",
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  statItem: {
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
  },
  statValue: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFF",
  },
  statLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.6)",
    marginTop: Spacing.xs,
  },
});
