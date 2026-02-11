import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { Platform, StyleSheet } from "react-native";

import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/context/AuthContext";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { HeaderTitle } from "@/components/HeaderTitle";

import EventsScreen from "@/screens/EventsScreen";
import TicketsScreen from "@/screens/TicketsScreen";
import ProfileScreen from "@/screens/ProfileScreen";
import ScanScreen from "@/screens/ScanScreen";
import ScanHistoryScreen from "@/screens/ScanHistoryScreen";
import DashboardScreen from "@/screens/DashboardScreen";
import AdminEventsScreen from "@/screens/AdminEventsScreen";
import OrganizerDashboardScreen from "@/screens/OrganizerDashboardScreen";

export type MainTabParamList = {
  Events: undefined;
  Tickets: undefined;
  Profile: undefined;
  Scan: undefined;
  History: undefined;
  Dashboard: undefined;
  AdminEvents: undefined;
  OrgDashboard: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export default function MainTabNavigator() {
  const { theme, isDark } = useTheme();
  const { role } = useAuth();
  const screenOptions = useScreenOptions();

  const tabScreenOptions = {
    tabBarActiveTintColor: theme.primary,
    tabBarInactiveTintColor: theme.tabIconDefault,
    tabBarStyle: {
      position: "absolute" as const,
      backgroundColor: Platform.select({
        ios: "transparent",
        android: theme.backgroundRoot,
      }),
      borderTopWidth: 0,
      elevation: 0,
    },
    tabBarBackground: () =>
      Platform.OS === "ios" ? (
        <BlurView
          intensity={100}
          tint={isDark ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
        />
      ) : null,
  };

  if (role === "SCANNER") {
    return (
      <Tab.Navigator screenOptions={{ ...tabScreenOptions, ...screenOptions }}>
        <Tab.Screen
          name="Scan"
          component={ScanScreen}
          options={{
            headerTitle: () => <HeaderTitle title="Scanner" />,
            tabBarIcon: ({ color, size }) => (
              <Feather name="camera" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="History"
          component={ScanHistoryScreen}
          options={{
            headerTitle: "Scan History",
            tabBarIcon: ({ color, size }) => (
              <Feather name="list" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileScreen}
          options={{
            headerTitle: "Profile",
            tabBarIcon: ({ color, size }) => (
              <Feather name="user" size={size} color={color} />
            ),
          }}
        />
      </Tab.Navigator>
    );
  }

  if (role === "ADMIN" || role === "SUPER_ADMIN") {
    return (
      <Tab.Navigator screenOptions={{ ...tabScreenOptions, ...screenOptions }}>
        <Tab.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{
            headerTitle: () => <HeaderTitle title="Dashboard" />,
            tabBarIcon: ({ color, size }) => (
              <Feather name="bar-chart-2" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="AdminEvents"
          component={AdminEventsScreen}
          options={{
            headerTitle: "Events",
            tabBarLabel: "Events",
            tabBarIcon: ({ color, size }) => (
              <Feather name="calendar" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Scan"
          component={ScanScreen}
          options={{
            headerTitle: () => <HeaderTitle title="Scanner" />,
            tabBarIcon: ({ color, size }) => (
              <Feather name="camera" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileScreen}
          options={{
            headerTitle: "Profile",
            tabBarIcon: ({ color, size }) => (
              <Feather name="user" size={size} color={color} />
            ),
          }}
        />
      </Tab.Navigator>
    );
  }

  if (role === "ORGANIZER") {
    return (
      <Tab.Navigator screenOptions={{ ...tabScreenOptions, ...screenOptions }}>
        <Tab.Screen
          name="OrgDashboard"
          component={OrganizerDashboardScreen}
          options={{
            headerTitle: () => <HeaderTitle title="Organization" />,
            tabBarLabel: "Dashboard",
            tabBarIcon: ({ color, size }) => (
              <Feather name="briefcase" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Scan"
          component={ScanScreen}
          options={{
            headerTitle: () => <HeaderTitle title="Scanner" />,
            tabBarIcon: ({ color, size }) => (
              <Feather name="camera" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileScreen}
          options={{
            headerTitle: "Profile",
            tabBarIcon: ({ color, size }) => (
              <Feather name="user" size={size} color={color} />
            ),
          }}
        />
      </Tab.Navigator>
    );
  }

  return (
    <Tab.Navigator screenOptions={{ ...tabScreenOptions, ...screenOptions }}>
      <Tab.Screen
        name="Events"
        component={EventsScreen}
        options={{
          headerTitle: () => <HeaderTitle title="TicketFlow" />,
          tabBarIcon: ({ color, size }) => (
            <Feather name="calendar" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Tickets"
        component={TicketsScreen}
        options={{
          headerTitle: "My Tickets",
          tabBarIcon: ({ color, size }) => (
            <Feather name="tag" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          headerTitle: "Profile",
          tabBarIcon: ({ color, size }) => (
            <Feather name="user" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}
