import React, { useEffect, useState, useRef, useCallback } from "react";
import { View, StyleSheet, ScrollView, Platform, AppState, AppStateStatus, Pressable, ActivityIndicator, Modal, TextInput, KeyboardAvoidingView, Share as RNShare, Image, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute, RouteProp, useFocusEffect, useNavigation } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import QRCode from "react-native-qrcode-svg";
import * as ScreenCapture from "expo-screen-capture";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import ViewShot from "react-native-view-shot";
import Animated, { FadeInDown, FadeIn } from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { Spacing, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { getApiUrl } from "@/lib/query-client";

type RouteParams = RouteProp<RootStackParamList, "TicketDetail">;

const QR_REFRESH_INTERVAL = 15 * 60 * 1000; // 15 minutes
const QR_WARNING_THRESHOLD = 60 * 1000; // Show warning when 1 min left

export default function TicketDetailScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const route = useRoute<RouteParams>();
  const { accessToken, user } = useAuth();
  const queryClient = useQueryClient();

  const { ticketId } = route.params;
  const navigation = useNavigation();
  
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
  const [isScreenVisible, setIsScreenVisible] = useState(true);
  const [timeUntilRefresh, setTimeUntilRefresh] = useState<number>(QR_REFRESH_INTERVAL);
  const [sessionId] = useState(() => `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
  
  // Share/Transfer state
  const [showShareModal, setShowShareModal] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareSuccess, setShareSuccess] = useState(false);
  
  const viewShotRef = useRef<ViewShot>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch ticket with fresh QR
  const { data: ticketData, isLoading, refetch } = useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: async () => {
      const response = await fetch(new URL(`/api/tickets/${ticketId}`, getApiUrl()).toString(), {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (!response.ok) throw new Error("Failed to fetch ticket");
      const data = await response.json();
      return data.ticket;
    },
    enabled: !!accessToken && !!ticketId,
    staleTime: 0, // Always fetch fresh data
  });

  const ticket = ticketData;
  const event = ticket?.event || ticket?.events;

  // Check for pending outgoing transfer
  const { data: outgoingTransfers = [], refetch: refetchTransfers } = useQuery<any[]>({
    queryKey: ["transfers", "outgoing", user?.id],
    queryFn: async () => {
      if (!accessToken) return [];
      const response = await fetch(new URL("/api/transfers/outgoing", getApiUrl()).toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) return [];
      const data = await response.json();
      return data.transfers || [];
    },
    enabled: !!accessToken,
  });

  const pendingTransfer = outgoingTransfers.find(t => t.ticket_id === ticketId && t.status === "PENDING");
  const hasPendingTransfer = !!pendingTransfer;
  const pendingTransferTo = pendingTransfer?.to_user?.email;

  // Refresh QR mutation
  const refreshQRMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(new URL(`/api/tickets/${ticketId}/refresh-qr`, getApiUrl()).toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ sessionId }),
      });
      if (!response.ok) throw new Error("Failed to refresh QR");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["ticket", ticketId], (old: any) => ({
        ...old,
        qr_token: data.qrToken,
        qrToken: data.qrToken,
        qr_expires_at: data.expiresAt,
      }));
      calculateTimeUntilRefresh(data.expiresAt);
    },
  });

  // Transfer ticket mutation
  const transferMutation = useMutation({
    mutationFn: async (toEmail: string) => {
      const response = await fetch(new URL(`/api/tickets/${ticketId}/transfer`, getApiUrl()).toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ toEmail }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Transfer failed");
      }
      return data;
    },
    onSuccess: () => {
      setShareSuccess(true);
      setShareError(null);
      refetchTransfers();
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      setTimeout(() => {
        setShowShareModal(false);
        setShareSuccess(false);
        setRecipientEmail("");
      }, 2500);
    },
    onError: (error: Error) => {
      setShareError(error.message);
      setShareSuccess(false);
    },
  });

  // Cancel transfer mutation
  const cancelTransferMutation = useMutation({
    mutationFn: async (transferId: string) => {
      const response = await fetch(new URL(`/api/transfers/${transferId}/cancel`, getApiUrl()).toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to cancel transfer");
      }
      return data;
    },
    onSuccess: () => {
      refetchTransfers();
      queryClient.invalidateQueries({ queryKey: ["transfers"] });
    },
  });

  const handleCancelTransfer = () => {
    if (pendingTransfer?.id) {
      cancelTransferMutation.mutate(pendingTransfer.id);
    }
  };

  const handleShareTicket = () => {
    if (!recipientEmail.trim()) {
      setShareError("Please enter an email address");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(recipientEmail.trim())) {
      setShareError("Please enter a valid email address");
      return;
    }
    if (recipientEmail.trim().toLowerCase() === user?.email?.toLowerCase()) {
      setShareError("You cannot transfer a ticket to yourself");
      return;
    }
    setShareError(null);
    transferMutation.mutate(recipientEmail.trim().toLowerCase());
  };

  // Calculate time until QR refresh needed
  const calculateTimeUntilRefresh = useCallback((expiresAt?: string) => {
    if (!expiresAt) {
      setTimeUntilRefresh(QR_REFRESH_INTERVAL);
      return;
    }
    const expiryTime = new Date(expiresAt).getTime();
    const now = Date.now();
    const remaining = Math.max(0, expiryTime - now);
    setTimeUntilRefresh(remaining);
  }, []);

  // Handle app state changes (foreground/background)
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      setAppState(nextAppState);
      setIsScreenVisible(nextAppState === "active");
      
      // Refresh QR when coming back to foreground
      if (nextAppState === "active" && ticket?.status === "ACTIVE") {
        refetch();
      }
    });

    return () => subscription.remove();
  }, [ticket?.status, refetch]);

  // Anti-screenshot protection
  useFocusEffect(
    useCallback(() => {
      // Prevent screenshots when viewing ticket
      const preventCapture = async () => {
        try {
          await ScreenCapture.preventScreenCaptureAsync();
        } catch (e) {
          // Web doesn't support this
        }
      };
      
      const allowCapture = async () => {
        try {
          await ScreenCapture.allowScreenCaptureAsync();
        } catch (e) {
          // Web doesn't support this
        }
      };

      if (ticket?.status === "ACTIVE") {
        preventCapture();
      }

      return () => {
        allowCapture();
      };
    }, [ticket?.status])
  );

  // Countdown timer
  useEffect(() => {
    if (ticket?.qr_expires_at) {
      calculateTimeUntilRefresh(ticket.qr_expires_at);
    }

    countdownRef.current = setInterval(() => {
      setTimeUntilRefresh((prev) => {
        const next = prev - 1000;
        if (next <= 0 && ticket?.status === "ACTIVE" && isScreenVisible) {
          refreshQRMutation.mutate();
          return QR_REFRESH_INTERVAL;
        }
        return next;
      });
    }, 1000);

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [ticket?.qr_expires_at, ticket?.status, isScreenVisible]);

  // Auto-refresh QR periodically
  useEffect(() => {
    if (ticket?.status === "ACTIVE" && isScreenVisible) {
      refreshTimerRef.current = setTimeout(() => {
        refreshQRMutation.mutate();
      }, QR_REFRESH_INTERVAL);
    }

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [ticket?.status, isScreenVisible]);

  const formatCountdown = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: theme.backgroundRoot }]}>
        <ActivityIndicator size="large" color={theme.accent} />
        <ThemedText style={[styles.loadingText, { color: theme.textSecondary, marginTop: Spacing.md }]}>
          Loading ticket...
        </ThemedText>
      </View>
    );
  }

  if (!ticket || !event) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: theme.backgroundRoot }]}>
        <Feather name="alert-circle" size={48} color={theme.textSecondary} />
        <ThemedText style={[styles.errorText, { color: theme.textSecondary }]}>
          Ticket not found
        </ThemedText>
      </View>
    );
  }

  const isUsed = ticket.status === "USED";
  const isActive = ticket.status === "ACTIVE";
  const qrToken = ticket.qr_token || ticket.qrToken;
  const isQRExpiringSoon = timeUntilRefresh < QR_WARNING_THRESHOLD;

  // Capture ticket view as image
  const captureTicket = async (): Promise<string | null> => {
    // Web doesn't support react-native-view-shot
    if (Platform.OS === 'web') {
      Alert.alert(
        "Not Available on Web",
        "Share and download features are only available on mobile devices. Please use the mobile app to access this feature."
      );
      return null;
    }

    if (!viewShotRef.current) {
      Alert.alert("Error", "Unable to capture ticket. Please try again.");
      return null;
    }

    try {
      setIsCapturing(true);
      const uri = await viewShotRef.current.capture();
      return uri;
    } catch (error) {
      console.error('Error capturing ticket:', error);
      Alert.alert("Error", "Failed to capture ticket image.");
      return null;
    } finally {
      setIsCapturing(false);
    }
  };

  // Share ticket image
  const handleShareTicketDownload = async () => {
    // Web fallback - use basic share
    if (Platform.OS === 'web') {
      try {
        await RNShare.share({
          message: `My ticket for ${event.title}\n\nTicket ID: ${ticket.ticket_number || ticket.id.slice(0, 5).toUpperCase()}\nGate: ${ticket.gate || 'Main'}\nDate: ${new Date(event.date).toLocaleDateString()}\nTime: ${event.time}\nVenue: ${event.venue}`,
          title: `${event.title} Ticket`,
        });
      } catch (error) {
        console.error('Share error:', error);
      }
      return;
    }

    try {
      const imageUri = await captureTicket();
      if (!imageUri) return;

      const shareAvailable = await Sharing.isAvailableAsync();
      if (!shareAvailable) {
        Alert.alert("Error", "Sharing is not available on this device.");
        return;
      }

      await Sharing.shareAsync(imageUri, {
        mimeType: 'image/png',
        dialogTitle: `Share ${event.title} Ticket`,
        UTI: 'public.png',
      });
    } catch (error) {
      console.error('Share error:', error);
      Alert.alert("Error", "Failed to share ticket. Please try again.");
    }
  };

  // Download ticket image
  const handleDownloadTicket = async () => {
    // Web doesn't support saving images directly
    if (Platform.OS === 'web') {
      Alert.alert(
        "Not Available on Web",
        "Download feature is only available on mobile devices. Please use the mobile app to download your ticket."
      );
      return;
    }

    try {
      const imageUri = await captureTicket();
      if (!imageUri) return;

      // Check if we can share/save the file
      const shareAvailable = await Sharing.isAvailableAsync();
      if (shareAvailable) {
        await Sharing.shareAsync(imageUri, {
          mimeType: 'image/png',
          dialogTitle: 'Save Ticket',
          UTI: 'public.png',
        });
        Alert.alert("Success", "Ticket saved! Check your downloads or photos.");
      } else {
        Alert.alert("Error", "Saving is not available on this device.");
      }
    } catch (error) {
      console.error('Download error:', error);
      Alert.alert("Error", "Failed to download ticket. Please try again.");
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={isDark ? [theme.backgroundRoot, theme.backgroundDefault] : [theme.primary + '10', theme.backgroundRoot]}
        style={styles.backgroundGradient}
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={[styles.backButton, { backgroundColor: theme.cardBackground }]}
            hitSlop={8}
          >
            <Feather name="arrow-left" size={24} color={theme.text} />
          </Pressable>
          <ThemedText style={[styles.headerTitle, { color: theme.text }]}>Event Ticket</ThemedText>
          <Pressable
            onPress={handleShareTicketDownload}
            style={[styles.shareIconButton, { backgroundColor: theme.cardBackground, opacity: isCapturing ? 0.5 : 1 }]}
            hitSlop={8}
            disabled={isCapturing}
          >
            {isCapturing ? (
              <ActivityIndicator size="small" color={theme.text} />
            ) : (
              <Feather name="share-2" size={20} color={theme.text} />
            )}
          </Pressable>
        </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + Spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Ticket Card Container */}
        <Animated.View entering={FadeInDown.springify()} style={styles.ticketContainer}>
          <ViewShot
            ref={viewShotRef}
            options={{
              format: 'png',
              quality: 1.0,
            }}
            style={{ backgroundColor: theme.cardBackground }}
          >
          {/* Event Image */}
          {event?.imageUrl && (
            <View style={styles.eventImageContainer}>
              <Image
                source={{ uri: event.imageUrl }}
                style={styles.eventImage}
                resizeMode="cover"
              />
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.3)']}
                style={styles.eventImageGradient}
              />
            </View>
          )}

          {/* Ticket Card */}
          <View style={[styles.ticketCard, { backgroundColor: isDark ? "#1F2937" : "#FFFFFF" }]}>
            {/* Event Title */}
            <View style={styles.titleSection}>
              <ThemedText style={styles.eventTitleLarge}>{event.title}</ThemedText>
            </View>

            {/* Info Grid */}
            <View style={styles.infoGrid}>
              <View style={styles.infoRow}>
                <View style={styles.infoColumn}>
                  <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>Name</ThemedText>
                  <ThemedText style={[styles.infoValue, { color: theme.text }]}>{user?.name || 'Guest'}</ThemedText>
                </View>
                <View style={styles.infoColumn}>
                  <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>Gate</ThemedText>
                  <ThemedText style={[styles.infoValue, { color: theme.text }]}>Main</ThemedText>
                </View>
              </View>
              
              <View style={styles.infoRow}>
                <View style={styles.infoColumn}>
                  <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>Time</ThemedText>
                  <ThemedText style={[styles.infoValue, { color: theme.text }]}>{event.time || event.start_time}</ThemedText>
                </View>
                <View style={styles.infoColumn}>
                  <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>Date</ThemedText>
                  <ThemedText style={[styles.infoValue, { color: theme.text }]}>
                    {new Date(event.date || event.start_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                  </ThemedText>
                </View>
              </View>

              <View style={styles.infoRowFull}>
                <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>Place</ThemedText>
                <ThemedText style={[styles.infoValue, { color: theme.text }]} numberOfLines={2}>
                  {event.venue || event.venue_name}{event.location ? `, ${event.location}` : ''}
                </ThemedText>
              </View>
            </View>

            {/* Perforation Line */}
            <View style={styles.perforationLine}>
              <View style={[styles.perforationCircleLeft, { backgroundColor: isDark ? '#111827' : '#F3F4F6' }]} />
              {[...Array(20)].map((_, i) => (
                <View key={i} style={[styles.perforationDot, { backgroundColor: theme.textSecondary }]} />
              ))}
              <View style={[styles.perforationCircleRight, { backgroundColor: isDark ? '#111827' : '#F3F4F6' }]} />
            </View>

            {/* QR Section */}
            <View style={styles.qrSection}>
              <View style={styles.qrSectionHeader}>
                <ThemedText style={[styles.qrSectionTitle, { color: theme.text }]}>
                  Scan this QR code{isUsed ? ' (Used)' : ''}
                </ThemedText>
                <ThemedText style={[styles.qrSectionSubtitle, { color: theme.textSecondary }]}>
                  or show this ticket at entry
                </ThemedText>
              </View>

              {/* QR Code - Only visible when app is in foreground */}
              {isScreenVisible && !isUsed ? (
                <View style={styles.qrContainer}>
                  <View style={[styles.qrWrapper, { backgroundColor: isDark ? "#374151" : "#F9FAFB" }]}>
                    {qrToken ? (
                      <QRCode
                        value={qrToken}
                        size={180}
                        color={isDark ? "#FFFFFF" : "#000000"}
                        backgroundColor={isDark ? "#374151" : "#F9FAFB"}
                      />
                    ) : (
                      <View style={styles.qrPlaceholder}>
                        <ActivityIndicator size="large" color={theme.primary} />
                      </View>
                    )}
                  </View>
                </View>
              ) : isUsed ? (
                <View style={styles.qrContainer}>
                  <View style={[styles.qrWrapper, { backgroundColor: isDark ? "#374151" : "#F9FAFB" }]}>
                    <View style={[styles.usedBadge, { backgroundColor: '#10B981' + '20' }]}>
                      <Feather name="check-circle" size={20} color="#10B981" />
                      <ThemedText style={[styles.usedText, { color: "#10B981" }]}>Attended</ThemedText>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={styles.qrHidden}>
                  <View style={[styles.qrWrapper, { backgroundColor: isDark ? "#374151" : "#F9FAFB" }]}>
                    <Feather name="eye-off" size={48} color={theme.textSecondary} />
                  </View>
                  <ThemedText style={[styles.hiddenText, { color: theme.textSecondary }]}>
                    Return to app to view QR
                  </ThemedText>
                </View>
              )}

              {/* Ticket ID */}
              <View style={styles.ticketIdSection}>
                <ThemedText style={[styles.ticketIdLabel, { color: theme.textSecondary }]}>
                  Ticket ID:
                </ThemedText>
                <ThemedText style={[styles.ticketIdValue, { color: theme.text }]}>
                  {ticket.ticket_number || `${ticket.id.slice(0, 5).toUpperCase()}`}
                </ThemedText>
              </View>
            </View>
          </View>
          </ViewShot>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            {isActive && !hasPendingTransfer && (
              <Pressable 
                onPress={() => {
                  setShowShareModal(true);
                  setShareError(null);
                  setShareSuccess(false);
                  setRecipientEmail("");
                }}
                style={styles.shareButtonIcon}
              >
                <Feather name="share-2" size={20} color={theme.primary} />
              </Pressable>
            )}
            <LinearGradient
              colors={[theme.primary, theme.primary + 'DD']}
              style={styles.downloadButton}
            >
              <Pressable 
                onPress={handleDownloadTicket}
                style={styles.downloadButtonInner}
                disabled={isCapturing}
              >
                {isCapturing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Feather name="download" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <ThemedText style={styles.downloadButtonText}>Download Ticket</ThemedText>
                  </>
                )}
              </Pressable>
            </LinearGradient>
          </View>
        </Animated.View>

        {/* Security Notice */}
        {isActive && (
          <Animated.View entering={FadeIn.delay(200)} style={[styles.securitySection, { backgroundColor: isDark ? theme.cardBackground : theme.backgroundSecondary }]}>
            <Feather name="shield" size={18} color={theme.primary} />
            <View style={styles.securityTextContainer}>
              <ThemedText style={[styles.securityTitle, { color: theme.text }]}>
                Secure QR Code
              </ThemedText>
              <ThemedText style={[styles.securityText, { color: theme.textSecondary }]}>
                This QR code is cryptographically signed and can only be scanned once for entry. Screenshots are blocked for your security.
              </ThemedText>
            </View>
          </Animated.View>
        )}

        {/* Transfer Status */}
        {isActive && hasPendingTransfer && (
          <Animated.View entering={FadeIn.delay(300)} style={styles.pendingTransferSection}>
            <View style={[styles.pendingTransferInfo, { backgroundColor: isDark ? "#451A03" : "#FEF3C7" }]}>
              <View style={[styles.pendingIconWrapper, { backgroundColor: '#F59E0B' + '20' }]}>
                <Feather name="clock" size={20} color="#F59E0B" />
              </View>
              <View style={styles.pendingTransferTextContainer}>
                <ThemedText style={[styles.pendingTransferTitle, { color: theme.text }]}>
                  Transfer Pending
                </ThemedText>
                <ThemedText style={[styles.pendingTransferText, { color: theme.textSecondary }]}>
                  Waiting for {pendingTransferTo} to accept
                </ThemedText>
              </View>
            </View>
            <Pressable 
              style={[styles.cancelTransferButton, { backgroundColor: isDark ? '#7F1D1D' : '#FEE2E2' }]}
              onPress={handleCancelTransfer}
              disabled={cancelTransferMutation.isPending}
              testID="button-cancel-transfer"
            >
              {cancelTransferMutation.isPending ? (
                <ActivityIndicator size="small" color="#DC2626" />
              ) : (
                <>
                  <Feather name="x-circle" size={18} color="#DC2626" />
                  <ThemedText style={[styles.cancelTransferButtonText, { color: '#DC2626' }]}>Cancel Transfer</ThemedText>
                </>
              )}
            </Pressable>
          </Animated.View>
        )}
      </ScrollView>
      </LinearGradient>

      {/* Share/Transfer Modal */}
      <Modal
        visible={showShareModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowShareModal(false)}
      >
        <KeyboardAvoidingView 
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable 
            style={styles.modalBackground}
            onPress={() => setShowShareModal(false)}
          />
          <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>Transfer Ticket</ThemedText>
              <Pressable 
                onPress={() => setShowShareModal(false)}
                hitSlop={8}
              >
                <Feather name="x" size={24} color={theme.text} />
              </Pressable>
            </View>

            {shareSuccess ? (
              <View style={styles.successContainer}>
                <View style={[styles.successIcon, { backgroundColor: "#FFF3E0" }]}>
                  <Feather name="send" size={48} color="#FF9800" />
                </View>
                <ThemedText style={styles.successTitle}>Transfer Request Sent!</ThemedText>
                <ThemedText style={[styles.successText, { color: theme.textSecondary }]}>
                  {recipientEmail} has 24 hours to accept the transfer. The ticket stays with you until they accept.
                </ThemedText>
              </View>
            ) : (
              <>
                <ThemedText style={[styles.modalDescription, { color: theme.textSecondary }]}>
                  Enter the email address of the person you want to transfer this ticket to. They must be a registered user.
                </ThemedText>

                <View style={styles.inputContainer}>
                  <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>
                    Recipient's Email
                  </ThemedText>
                  <TextInput
                    style={[styles.emailInput, { 
                      backgroundColor: isDark ? "#2A2A2A" : "#F5F5F5",
                      color: theme.text,
                      borderColor: shareError ? "#F44336" : theme.border
                    }]}
                    value={recipientEmail}
                    onChangeText={(text) => {
                      setRecipientEmail(text);
                      setShareError(null);
                    }}
                    placeholder="email@example.com"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!transferMutation.isPending}
                    testID="input-recipient-email"
                  />
                  {shareError ? (
                    <ThemedText style={styles.errorText}>{shareError}</ThemedText>
                  ) : null}
                </View>

                <View style={[styles.transferWarning, { backgroundColor: isDark ? "#3A2A1A" : "#FFF3E0" }]}>
                  <Feather name="alert-triangle" size={16} color="#FF9800" />
                  <ThemedText style={[styles.transferWarningText, { color: theme.textSecondary }]}>
                    This action cannot be undone. Once transferred, you will no longer have access to this ticket.
                  </ThemedText>
                </View>

                <View style={styles.modalActions}>
                  <Pressable 
                    style={[styles.cancelButton, { borderColor: theme.border }]}
                    onPress={() => setShowShareModal(false)}
                    disabled={transferMutation.isPending}
                  >
                    <ThemedText style={[styles.cancelButtonText, { color: theme.text }]}>Cancel</ThemedText>
                  </Pressable>
                  <Pressable 
                    style={[styles.confirmButton, { backgroundColor: theme.accent, opacity: transferMutation.isPending ? 0.7 : 1 }]}
                    onPress={handleShareTicket}
                    disabled={transferMutation.isPending}
                    testID="button-confirm-transfer"
                  >
                    {transferMutation.isPending ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <ThemedText style={styles.confirmButtonText}>Transfer</ThemedText>
                    )}
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundGradient: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  shareIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  centered: {
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  errorText: {
    textAlign: "center",
    marginTop: Spacing.lg,
    fontSize: 16,
  },
  ticketContainer: {
    marginBottom: Spacing.xl,
  },
  eventImageContainer: {
    width: "100%",
    height: 200,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    overflow: "hidden",
  },
  eventImage: {
    width: "100%",
    height: "100%",
  },
  eventImageGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
  },
  ticketCard: {
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  titleSection: {
    padding: Spacing.xl,
    paddingBottom: Spacing.lg,
  },
  eventTitleLarge: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 32,
  },
  infoGrid: {
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  infoRow: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  infoColumn: {
    flex: 1,
  },
  infoRowFull: {
    paddingTop: Spacing.xs,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: "600",
  },
  perforationLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginVertical: Spacing.xl,
    paddingHorizontal: Spacing.xs,
  },
  perforationCircleLeft: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginLeft: -12,
  },
  perforationCircleRight: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: -12,
  },
  perforationDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    opacity: 0.3,
  },
  qrSection: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
    alignItems: "center",
  },
  qrSectionHeader: {
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  qrSectionTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },
  qrSectionSubtitle: {
    fontSize: 13,
  },
  qrContainer: {
    marginBottom: Spacing.md,
  },
  qrWrapper: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 220,
  },
  qrPlaceholder: {
    width: 180,
    height: 180,
    justifyContent: "center",
    alignItems: "center",
  },
  qrHidden: {
    alignItems: "center",
    gap: Spacing.md,
  },
  hiddenText: {
    fontSize: 14,
    textAlign: "center",
  },
  usedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  usedText: {
    fontSize: 15,
    fontWeight: "600",
  },
  ticketIdSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    marginTop: Spacing.md,
  },
  ticketIdLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  ticketIdValue: {
    fontSize: 12,
    fontWeight: "700",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  actionButtons: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.lg,
    alignItems: "center",
  },
  shareButtonIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  downloadButton: {
    flex: 1,
    borderRadius: BorderRadius.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  downloadButtonInner: {
    paddingVertical: Spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  downloadButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  securitySection: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  securityTextContainer: {
    flex: 1,
  },
  securityTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: Spacing.xs,
  },
  securityText: {
    fontSize: 13,
    lineHeight: 18,
  },
  pendingTransferSection: {
    gap: Spacing.md,
  },
  pendingTransferInfo: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    gap: Spacing.md,
  },
  pendingIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  pendingTransferTextContainer: {
    flex: 1,
  },
  pendingTransferTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  pendingTransferText: {
    fontSize: 13,
  },
  cancelTransferButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    gap: Spacing.sm,
  },
  cancelTransferButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  modalContent: {
    width: "90%",
    maxWidth: 400,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  modalDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: Spacing.xl,
  },
  inputContainer: {
    marginBottom: Spacing.lg,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "500",
    marginBottom: Spacing.sm,
  },
  emailInput: {
    fontSize: 16,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  errorText: {
    color: "#F44336",
    fontSize: 13,
    marginTop: Spacing.sm,
  },
  transferWarning: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.xl,
  },
  transferWarningText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  modalActions: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  confirmButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
  confirmButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  successContainer: {
    alignItems: "center",
    paddingVertical: Spacing.xl,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: Spacing.sm,
  },
  successText: {
    fontSize: 14,
    textAlign: "center",
  },
});
