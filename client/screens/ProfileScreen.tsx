import React, { useState } from "react";
import { View, StyleSheet, Pressable, Alert, TextInput, Modal, ActivityIndicator, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";

import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { useResponsive, responsiveValue } from "@/hooks/useResponsive";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { getApiUrl } from "@/lib/query-client";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme, isDark } = useTheme();
  const { user, role, logout, accessToken, updateUser } = useAuth();
  const responsive = useResponsive();
  
  const containerMaxWidth = responsiveValue(responsive, { mobile: undefined, tablet: 600, desktop: 560, default: undefined });
  const topPadding = Platform.OS === "web" ? 20 : headerHeight;
  const bottomPadding = Platform.OS === "web" ? 40 : tabBarHeight + 20;

  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [isLogoutModalVisible, setIsLogoutModalVisible] = useState(false);
  const [editName, setEditName] = useState(user?.name || "");
  const [editPhone, setEditPhone] = useState(user?.phone || "");
  const [isSaving, setIsSaving] = useState(false);

  const handleLogout = () => {
    if (Platform.OS === "web") {
      setIsLogoutModalVisible(true);
    } else {
      Alert.alert("Log Out", "Are you sure you want to log out?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: logout,
        },
      ]);
    }
  };

  const confirmLogout = async () => {
    setIsLogoutModalVisible(false);
    await logout();
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert("Error", "Name is required");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(new URL("/api/user/profile", getApiUrl()).toString(), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          name: editName.trim(),
          phone: editPhone.trim() || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to update profile");
      }

      updateUser({ name: editName.trim(), phone: editPhone.trim() || "" });
      setIsEditModalVisible(false);
      Alert.alert("Success", "Profile updated successfully");
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  const getRoleBadgeColor = () => {
    switch (role) {
      case "ADMIN":
      case "SUPER_ADMIN":
        return theme.primary;
      case "SCANNER":
        return theme.accent;
      case "ORGANIZER":
        return "#9C27B0";
      default:
        return theme.success;
    }
  };

  const getRoleIcon = (): keyof typeof Feather.glyphMap => {
    switch (role) {
      case "ADMIN":
      case "SUPER_ADMIN":
        return "settings";
      case "SCANNER":
        return "camera";
      case "ORGANIZER":
        return "briefcase";
      default:
        return "user";
    }
  };

  const getRoleLabel = () => {
    switch (role) {
      case "SUPER_ADMIN":
        return "Super Admin";
      case "ORGANIZER":
        return "Organizer";
      default:
        return role;
    }
  };

  return (
    <>
      <KeyboardAwareScrollViewCompat
        style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: topPadding + Spacing.xl,
            paddingBottom: bottomPadding,
            maxWidth: containerMaxWidth,
            alignSelf: containerMaxWidth ? "center" : undefined,
            width: containerMaxWidth ? "100%" : undefined,
          },
        ]}
        scrollIndicatorInsets={{ bottom: insets.bottom }}
      >
        <View style={styles.avatarContainer}>
          <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
            <ThemedText style={styles.avatarText}>
              {user?.name?.charAt(0).toUpperCase() || "U"}
            </ThemedText>
          </View>
          <ThemedText type="h2" style={styles.name}>
            {user?.name || "Guest"}
          </ThemedText>
          <ThemedText style={[styles.email, { color: theme.textSecondary }]}>
            {user?.email || ""}
          </ThemedText>
          {user?.phone ? (
            <View style={styles.phoneContainer}>
              <Feather name="phone" size={14} color={theme.textSecondary} />
              <ThemedText style={[styles.phone, { color: theme.textSecondary }]}>
                {user.phone}
              </ThemedText>
            </View>
          ) : null}

          <View style={[styles.roleBadge, { backgroundColor: getRoleBadgeColor() }]}>
            <Feather name={getRoleIcon()} size={14} color="#FFF" />
            <ThemedText style={styles.roleText}>{getRoleLabel()}</ThemedText>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <MenuItem
            icon="edit-2"
            label="Edit Profile"
            theme={theme}
            onPress={() => {
              setEditName(user?.name || "");
              setEditPhone(user?.phone || "");
              setIsEditModalVisible(true);
            }}
          />
          <MenuItem
            icon="bell"
            label="Notifications"
            theme={theme}
            onPress={() => {}}
          />
          <MenuItem
            icon="help-circle"
            label="Help & Support"
            theme={theme}
            onPress={() => {}}
          />
          <MenuItem
            icon="file-text"
            label="Terms of Service"
            theme={theme}
            onPress={() => {}}
          />
          <MenuItem
            icon="shield"
            label="Privacy Policy"
            theme={theme}
            onPress={() => {}}
            isLast
          />
        </View>

        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <Pressable style={styles.menuItem} onPress={handleLogout} testID="button-logout">
            <View style={[styles.menuIcon, { backgroundColor: "rgba(255,51,102,0.1)" }]}>
              <Feather name="log-out" size={18} color={theme.error} />
            </View>
            <ThemedText style={[styles.menuLabel, { color: theme.error }]}>
              Log Out
            </ThemedText>
          </Pressable>
        </View>

        <ThemedText style={[styles.version, { color: theme.textSecondary }]}>
          TicketFlow v1.0.0
        </ThemedText>
      </KeyboardAwareScrollViewCompat>

      <Modal
        visible={isEditModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: isDark ? "#1A1A1A" : "#FFFFFF" }]}>
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setIsEditModalVisible(false)}>
              <ThemedText style={[styles.modalCancel, { color: theme.textSecondary }]}>Cancel</ThemedText>
            </Pressable>
            <ThemedText style={styles.modalTitle}>Edit Profile</ThemedText>
            <Pressable onPress={handleSaveProfile} disabled={isSaving}>
              {isSaving ? (
                <ActivityIndicator size="small" color={theme.accent} />
              ) : (
                <ThemedText style={[styles.modalSave, { color: theme.accent }]}>Save</ThemedText>
              )}
            </Pressable>
          </View>

          <View style={styles.modalContent}>
            <View style={styles.inputGroup}>
              <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Full Name</ThemedText>
              <TextInput
                style={[styles.modalInput, { backgroundColor: isDark ? "#2A2A2A" : "#F5F5F5", color: theme.text }]}
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter your name"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="words"
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Phone Number</ThemedText>
              <TextInput
                style={[styles.modalInput, { backgroundColor: isDark ? "#2A2A2A" : "#F5F5F5", color: theme.text }]}
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="Enter your phone number"
                placeholderTextColor={theme.textSecondary}
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.inputLabel, { color: theme.textSecondary }]}>Email</ThemedText>
              <View style={[styles.readOnlyInput, { backgroundColor: isDark ? "#2A2A2A" : "#F5F5F5" }]}>
                <ThemedText style={[styles.readOnlyText, { color: theme.textSecondary }]}>
                  {user?.email}
                </ThemedText>
                <Feather name="lock" size={16} color={theme.textSecondary} />
              </View>
              <ThemedText style={[styles.inputHint, { color: theme.textSecondary }]}>
                Email cannot be changed
              </ThemedText>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isLogoutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsLogoutModalVisible(false)}
      >
        <Pressable 
          style={styles.logoutModalOverlay} 
          onPress={() => setIsLogoutModalVisible(false)}
        >
          <View style={[styles.logoutModalContent, { backgroundColor: theme.cardBackground }]}>
            <ThemedText style={styles.logoutModalTitle}>Log Out</ThemedText>
            <ThemedText style={[styles.logoutModalMessage, { color: theme.textSecondary }]}>
              Are you sure you want to log out?
            </ThemedText>
            <View style={styles.logoutModalButtons}>
              <Pressable
                style={[styles.logoutModalButton, { backgroundColor: theme.backgroundSecondary }]}
                onPress={() => setIsLogoutModalVisible(false)}
              >
                <ThemedText style={styles.logoutModalButtonText}>Cancel</ThemedText>
              </Pressable>
              <Pressable
                style={[styles.logoutModalButton, { backgroundColor: theme.error }]}
                onPress={confirmLogout}
                testID="button-confirm-logout"
              >
                <ThemedText style={[styles.logoutModalButtonText, { color: "#FFF" }]}>Log Out</ThemedText>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

function MenuItem({
  icon,
  label,
  theme,
  onPress,
  isLast,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  theme: any;
  onPress: () => void;
  isLast?: boolean;
}) {
  return (
    <Pressable
      style={[styles.menuItem, !isLast && { borderBottomWidth: 1, borderBottomColor: theme.border }]}
      onPress={onPress}
    >
      <View style={[styles.menuIcon, { backgroundColor: theme.backgroundSecondary }]}>
        <Feather name={icon} size={18} color={theme.text} />
      </View>
      <ThemedText style={styles.menuLabel}>{label}</ThemedText>
      <Feather name="chevron-right" size={20} color={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  avatarContainer: {
    alignItems: "center",
    marginBottom: Spacing["2xl"],
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.lg,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: "700",
    color: "#FFF",
  },
  name: {
    marginBottom: Spacing.xs,
  },
  email: {
    fontSize: 14,
    marginBottom: Spacing.xs,
  },
  phoneContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  phone: {
    fontSize: 14,
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
  },
  roleText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
  card: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.small,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
  },
  version: {
    textAlign: "center",
    fontSize: 12,
    marginTop: Spacing.lg,
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  modalCancel: {
    fontSize: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  modalSave: {
    fontSize: 16,
    fontWeight: "600",
  },
  modalContent: {
    padding: Spacing.xl,
  },
  inputGroup: {
    marginBottom: Spacing.xl,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: Spacing.sm,
  },
  modalInput: {
    height: 48,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    fontSize: 16,
  },
  readOnlyInput: {
    height: 48,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  readOnlyText: {
    fontSize: 16,
  },
  inputHint: {
    fontSize: 12,
    marginTop: Spacing.xs,
  },
  logoutModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
  },
  logoutModalContent: {
    width: "100%",
    maxWidth: 320,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    alignItems: "center",
  },
  logoutModalTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: Spacing.md,
  },
  logoutModalMessage: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: Spacing.xl,
  },
  logoutModalButtons: {
    flexDirection: "row",
    gap: Spacing.md,
    width: "100%",
  },
  logoutModalButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
  },
  logoutModalButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
