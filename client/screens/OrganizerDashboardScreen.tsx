import React, { useState, useCallback } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  TextInput,
  Alert,
  Modal,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { useResponsive, responsiveValue } from "@/hooks/useResponsive";
import { Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { storage } from "@/lib/storage";
import { Event } from "@/types";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type TimePeriod = 'all' | 'today' | 'week' | 'month';

export default function OrganizerDashboardScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { accessToken, user } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const queryClient = useQueryClient();
  const responsive = useResponsive();
  
  const [showCreateOrg, setShowCreateOrg] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [activeTab, setActiveTab] = useState<"dashboard" | "team" | "settings">("dashboard");
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('all');
  
  const contentPadding = responsiveValue(responsive, { mobile: Spacing.md, tablet: Spacing.lg, desktop: Spacing.xl, default: Spacing.md });
  const topPadding = Platform.OS === "web" ? 20 : insets.top + 60;
  const bottomPadding = Platform.OS === "web" ? 40 : insets.bottom + 100;

  const { data: organizations = [], isLoading: orgsLoading, refetch: refetchOrgs } = useQuery({
    queryKey: ["organizations"],
    queryFn: () => storage.getOrganizations(accessToken!),
    enabled: !!accessToken,
  });

  const currentOrg = organizations[0];

  const { data: orgData, refetch: refetchOrg } = useQuery({
    queryKey: ["organization", currentOrg?.id],
    queryFn: () => storage.getOrganization(accessToken!, currentOrg.id),
    enabled: !!accessToken && !!currentOrg?.id,
  });

  const { data: stats, refetch: refetchStats } = useQuery({
    queryKey: ["org-stats", currentOrg?.id, timePeriod],
    queryFn: () => storage.getOrgStats(accessToken!, currentOrg.id, timePeriod),
    enabled: !!accessToken && !!currentOrg?.id,
    refetchInterval: 30000,
  });

  const { data: topEvents = [], refetch: refetchTopEvents } = useQuery({
    queryKey: ["top-events", currentOrg?.id],
    queryFn: () => storage.getTopEvents(accessToken!, currentOrg.id, 10),
    enabled: !!accessToken && !!currentOrg?.id,
    refetchInterval: 30000,
  });

  const { data: members = [], refetch: refetchMembers } = useQuery({
    queryKey: ["org-members", currentOrg?.id],
    queryFn: () => storage.getOrgMembers(accessToken!, currentOrg.id),
    enabled: !!accessToken && !!currentOrg?.id,
  });

  const handleRefresh = () => {
    refetchOrgs();
    refetchOrg();
    refetchStats();
    refetchTopEvents();
    refetchMembers();
  };

  const handleCreateEvent = () => {
    navigation.navigate("CreateEvent");
  };

  const handleEventPress = (eventId: string) => {
    navigation.navigate("EventStats", { eventId });
  };

  if (!currentOrg && !orgsLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
        <ScrollView
          contentContainerStyle={[styles.centeredContent, { paddingTop: topPadding, paddingHorizontal: contentPadding }]}
        >
          <EmptyState
            image={require("../../assets/images/empty-admin-events.png")}
            title="Create Your Organization"
            description="Set up your organization to start creating and managing events"
            actionLabel="Create Organization"
            onAction={() => setShowCreateOrg(true)}
          />
        </ScrollView>
        <CreateOrgModal
          visible={showCreateOrg}
          onClose={() => setShowCreateOrg(false)}
          theme={theme}
          accessToken={accessToken}
          userEmail={user?.email || ""}
          onSuccess={() => {
            setShowCreateOrg(false);
            refetchOrgs();
          }}
        />
      </View>
    );
  }

  const periodLabels: Record<TimePeriod, string> = {
    all: "All Time",
    today: "Today",
    week: "This Week",
    month: "This Month",
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { 
            paddingTop: topPadding, 
            paddingBottom: bottomPadding,
            paddingHorizontal: contentPadding,
            maxWidth: responsive.containerMaxWidth,
            alignSelf: responsive.isWeb && responsive.isDesktop ? "center" : undefined,
            width: responsive.isWeb && responsive.isDesktop ? "100%" : undefined,
          },
        ]}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={handleRefresh} tintColor={theme.primary} />
        }
      >
        <View style={styles.headerRow}>
          <ThemedText type="h3" style={styles.pageTitle}>Dashboard</ThemedText>
          <Pressable
            style={[styles.createBtn, { backgroundColor: theme.primary }]}
            onPress={handleCreateEvent}
          >
            <Feather name="plus" size={18} color="#FFF" />
            <ThemedText style={styles.createBtnText}>New Event</ThemedText>
          </Pressable>
        </View>

        <View style={styles.tabs}>
          {(["dashboard", "team", "settings"] as const).map((tab) => (
            <Pressable
              key={tab}
              style={[
                styles.tab,
                activeTab === tab && { borderBottomColor: theme.primary, borderBottomWidth: 2 },
              ]}
              onPress={() => setActiveTab(tab)}
            >
              <ThemedText
                style={[
                  styles.tabText,
                  { color: activeTab === tab ? theme.primary : theme.textSecondary },
                ]}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </ThemedText>
            </Pressable>
          ))}
        </View>

        {activeTab === "dashboard" && (
          <>
            <View style={styles.periodTabs}>
              {(["all", "today", "week", "month"] as TimePeriod[]).map((period) => (
                <Pressable
                  key={period}
                  style={[
                    styles.periodTab,
                    { backgroundColor: timePeriod === period ? theme.primary : theme.cardBackground },
                  ]}
                  onPress={() => setTimePeriod(period)}
                >
                  <ThemedText
                    style={[
                      styles.periodTabText,
                      { color: timePeriod === period ? "#FFF" : theme.textSecondary },
                    ]}
                  >
                    {periodLabels[period]}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            <View style={styles.statsGrid}>
              <StatCard
                icon="dollar-sign"
                iconComponent={<ThemedText style={[styles.currencyIcon, { color: theme.text }]}>₹</ThemedText>}
                value={`₹${(stats?.revenue || 0).toLocaleString("en-IN")}`}
                label="REVENUE"
                theme={theme}
              />
              <StatCard
                icon="tag"
                value={(stats?.ticketsSold || 0).toString()}
                label="TICKETS SOLD"
                theme={theme}
              />
              <StatCard
                icon="users"
                value={(stats?.checkedIn || 0).toString()}
                label="CHECKED IN"
                theme={theme}
              />
              <StatCard
                icon="shopping-cart"
                value={(stats?.events || 0).toString()}
                label="TOTAL EVENTS"
                theme={theme}
              />
            </View>

            <View style={styles.topEventsSection}>
              <ThemedText type="h4" style={styles.sectionTitle}>Top Events</ThemedText>
              
              {topEvents.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: theme.cardBackground }]}>
                  <Feather name="calendar" size={40} color={theme.textSecondary} />
                  <ThemedText style={{ color: theme.textSecondary, marginTop: Spacing.md, textAlign: "center" }}>
                    No events yet. Create your first event!
                  </ThemedText>
                  <Pressable
                    style={[styles.emptyCreateBtn, { backgroundColor: theme.primary }]}
                    onPress={handleCreateEvent}
                  >
                    <ThemedText style={{ color: "#FFF", fontWeight: "600" }}>Create Event</ThemedText>
                  </Pressable>
                </View>
              ) : (
                topEvents.map((event, index) => (
                  <TopEventCard
                    key={event.id}
                    event={event}
                    rank={index + 1}
                    theme={theme}
                    onPress={() => handleEventPress(event.id)}
                  />
                ))
              )}
            </View>
          </>
        )}

        {activeTab === "team" && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <ThemedText type="h4">Team Members</ThemedText>
              <Pressable
                style={[styles.addButton, { backgroundColor: theme.primary }]}
                onPress={() => setShowAddMember(true)}
              >
                <Feather name="user-plus" size={16} color="#FFF" />
                <ThemedText style={styles.addButtonText}>Add Scanner</ThemedText>
              </Pressable>
            </View>

            {members.map((member) => (
              <MemberCard key={member.id} member={member} theme={theme} userRole={orgData?.userRole} />
            ))}
          </View>
        )}

        {activeTab === "settings" && (
          <View style={styles.section}>
            <ThemedText type="h4" style={{ marginBottom: Spacing.lg }}>
              Organization Settings
            </ThemedText>
            <View style={[styles.settingsCard, { backgroundColor: theme.cardBackground }]}>
              <View style={styles.settingRow}>
                <ThemedText style={{ color: theme.textSecondary }}>Name</ThemedText>
                <ThemedText>{currentOrg?.name}</ThemedText>
              </View>
              <View style={styles.settingRow}>
                <ThemedText style={{ color: theme.textSecondary }}>Contact Email</ThemedText>
                <ThemedText>{currentOrg?.contact_email}</ThemedText>
              </View>
              <View style={styles.settingRow}>
                <ThemedText style={{ color: theme.textSecondary }}>City</ThemedText>
                <ThemedText>{currentOrg?.city || "Not set"}</ThemedText>
              </View>
              <View style={styles.settingRow}>
                <ThemedText style={{ color: theme.textSecondary }}>Currency</ThemedText>
                <ThemedText>₹ (INR)</ThemedText>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      <CreateOrgModal
        visible={showCreateOrg}
        onClose={() => setShowCreateOrg(false)}
        theme={theme}
        accessToken={accessToken}
        userEmail={user?.email || ""}
        onSuccess={() => {
          setShowCreateOrg(false);
          refetchOrgs();
        }}
      />

      <AddMemberModal
        visible={showAddMember}
        onClose={() => setShowAddMember(false)}
        theme={theme}
        accessToken={accessToken}
        orgId={currentOrg?.id}
        onSuccess={() => {
          setShowAddMember(false);
          refetchMembers();
        }}
      />
    </View>
  );
}

function StatCard({
  icon,
  iconComponent,
  value,
  label,
  theme,
}: {
  icon: string;
  iconComponent?: React.ReactNode;
  value: string;
  label: string;
  theme: any;
}) {
  return (
    <View style={[styles.statCard, { backgroundColor: theme.cardBackground, borderColor: theme.border }]}>
      <View style={[styles.statIconContainer, { backgroundColor: theme.backgroundSecondary }]}>
        {iconComponent || <Feather name={icon as any} size={18} color={theme.textSecondary} />}
      </View>
      <ThemedText style={styles.statValue}>{value}</ThemedText>
      <ThemedText style={[styles.statLabel, { color: theme.textSecondary }]}>{label}</ThemedText>
    </View>
  );
}

function TopEventCard({
  event,
  rank,
  theme,
  onPress,
}: {
  event: { id: string; title: string; totalTickets: number; ticketsSold: number; revenue: number };
  rank: number;
  theme: any;
  onPress: () => void;
}) {
  const progress = event.totalTickets > 0 ? (event.ticketsSold / event.totalTickets) * 100 : 0;

  return (
    <Pressable style={[styles.topEventCard, { backgroundColor: theme.cardBackground }]} onPress={onPress}>
      <View style={[styles.rankBadge, { backgroundColor: theme.primary }]}>
        <ThemedText style={styles.rankText}>{rank}</ThemedText>
      </View>
      <View style={styles.eventDetails}>
        <ThemedText style={styles.eventTitle} numberOfLines={1}>{event.title}</ThemedText>
        <ThemedText style={[styles.eventSubtitle, { color: theme.textSecondary }]}>
          {event.ticketsSold} / {event.totalTickets} sold
        </ThemedText>
        <View style={[styles.progressBarBg, { backgroundColor: theme.backgroundSecondary }]}>
          <View style={[styles.progressBarFill, { width: `${Math.min(progress, 100)}%`, backgroundColor: theme.success }]} />
        </View>
      </View>
      <ThemedText style={[styles.eventRevenue, { color: theme.success }]}>
        ₹{event.revenue.toLocaleString("en-IN")}
      </ThemedText>
    </Pressable>
  );
}

function MemberCard({ member, theme, userRole }: { member: any; theme: any; userRole?: string }) {
  return (
    <View style={[styles.memberCard, { backgroundColor: theme.cardBackground }]}>
      <View style={[styles.memberAvatar, { backgroundColor: theme.primary }]}>
        <ThemedText style={styles.memberInitial}>
          {member.user?.name?.charAt(0)?.toUpperCase() || "?"}
        </ThemedText>
      </View>
      <View style={styles.memberInfo}>
        <ThemedText style={{ fontWeight: "600" }}>{member.user?.name || "Unknown"}</ThemedText>
        <ThemedText style={{ color: theme.textSecondary, fontSize: 12 }}>{member.user?.email}</ThemedText>
      </View>
      <View style={[styles.roleBadge, { backgroundColor: member.role === "OWNER" ? theme.warning : theme.backgroundSecondary }]}>
        <ThemedText style={{ fontSize: 10, fontWeight: "700", color: member.role === "OWNER" ? "#000" : theme.text }}>
          {member.role}
        </ThemedText>
      </View>
    </View>
  );
}

function CreateOrgModal({
  visible,
  onClose,
  theme,
  accessToken,
  userEmail,
  onSuccess,
}: {
  visible: boolean;
  onClose: () => void;
  theme: any;
  accessToken: string | null;
  userEmail: string;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "Organization name is required");
      return;
    }
    setIsSubmitting(true);
    try {
      await storage.createOrganization(accessToken!, {
        name: name.trim(),
        contactEmail: userEmail,
        city: city.trim() || undefined,
      });
      setName("");
      setCity("");
      onSuccess();
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.modalHeader}>
            <ThemedText type="h4">Create Organization</ThemedText>
            <Pressable onPress={onClose}>
              <Feather name="x" size={24} color={theme.text} />
            </Pressable>
          </View>

          <View style={styles.modalBody}>
            <ThemedText style={[styles.label, { color: theme.textSecondary }]}>Organization Name *</ThemedText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
              value={name}
              onChangeText={setName}
              placeholder="e.g., Event Masters"
              placeholderTextColor={theme.textSecondary}
            />

            <ThemedText style={[styles.label, { color: theme.textSecondary, marginTop: Spacing.lg }]}>City</ThemedText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
              value={city}
              onChangeText={setCity}
              placeholder="e.g., Bangalore"
              placeholderTextColor={theme.textSecondary}
            />

            <Button onPress={handleCreate} disabled={isSubmitting} style={{ marginTop: Spacing.xl }}>
              {isSubmitting ? "Creating..." : "Create Organization"}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function AddMemberModal({
  visible,
  onClose,
  theme,
  accessToken,
  orgId,
  onSuccess,
}: {
  visible: boolean;
  onClose: () => void;
  theme: any;
  accessToken: string | null;
  orgId?: string;
  onSuccess: () => void;
}) {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAdd = async () => {
    if (!email.trim() || !orgId) {
      Alert.alert("Error", "Email is required");
      return;
    }
    setIsSubmitting(true);
    try {
      const result = await storage.addOrgMember(accessToken!, orgId, email.trim(), "SCANNER");
      if (result.success) {
        setEmail("");
        onSuccess();
        Alert.alert("Success", result.message);
      } else {
        Alert.alert("Error", result.message);
      }
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.modalHeader}>
            <ThemedText type="h4">Add Scanner</ThemedText>
            <Pressable onPress={onClose}>
              <Feather name="x" size={24} color={theme.text} />
            </Pressable>
          </View>

          <View style={styles.modalBody}>
            <ThemedText style={[styles.label, { color: theme.textSecondary }]}>Email Address *</ThemedText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.backgroundSecondary, color: theme.text }]}
              value={email}
              onChangeText={setEmail}
              placeholder="scanner@example.com"
              placeholderTextColor={theme.textSecondary}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <ThemedText style={[styles.helperText, { color: theme.textSecondary }]}>
              The person must have a TicketFlow account. They'll get scanner access after being added.
            </ThemedText>

            <Button onPress={handleAdd} disabled={isSubmitting} style={{ marginTop: Spacing.xl }}>
              {isSubmitting ? "Adding..." : "Add Scanner"}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: Spacing.lg },
  centeredContent: { flex: 1, justifyContent: "center", paddingHorizontal: Spacing.lg },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  pageTitle: {
    fontWeight: "700",
  },
  createBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    gap: 6,
  },
  createBtnText: {
    color: "#FFF",
    fontWeight: "600",
    fontSize: 14,
  },
  tabs: {
    flexDirection: "row",
    marginBottom: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.1)",
  },
  tab: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    marginRight: Spacing.md,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
  },
  periodTabs: {
    flexDirection: "row",
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
    flexWrap: "wrap",
  },
  periodTab: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  periodTabText: {
    fontSize: 12,
    fontWeight: "600",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    minWidth: "45%",
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    ...Shadows.small,
  },
  statIconContainer: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.md,
  },
  currencyIcon: {
    fontSize: 18,
    fontWeight: "700",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  topEventsSection: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  topEventCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    ...Shadows.small,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  rankText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 12,
  },
  eventDetails: {
    flex: 1,
    marginRight: Spacing.md,
  },
  eventTitle: {
    fontWeight: "600",
    fontSize: 14,
    marginBottom: 2,
  },
  eventSubtitle: {
    fontSize: 12,
    marginBottom: 6,
  },
  progressBarBg: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 2,
  },
  eventRevenue: {
    fontWeight: "700",
    fontSize: 14,
  },
  emptyCard: {
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
    ...Shadows.small,
  },
  emptyCreateBtn: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  section: { marginBottom: Spacing.xl },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    gap: 6,
  },
  addButtonText: { color: "#FFF", fontWeight: "600", fontSize: 13 },
  memberCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    ...Shadows.small,
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  memberInitial: { color: "#FFF", fontSize: 16, fontWeight: "700" },
  memberInfo: { flex: 1, marginLeft: Spacing.md },
  roleBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  settingsCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    ...Shadows.small,
  },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.05)",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.1)",
  },
  modalBody: { padding: Spacing.lg },
  label: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  input: {
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    fontSize: 16,
  },
  helperText: {
    fontSize: 12,
    marginTop: Spacing.sm,
    lineHeight: 18,
  },
});
