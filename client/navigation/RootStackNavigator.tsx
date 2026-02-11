import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Pressable, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import { HeaderButton } from "@react-navigation/elements";

import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/useTheme";
import { useScreenOptions } from "@/hooks/useScreenOptions";

import MainTabNavigator from "@/navigation/MainTabNavigator";
import LoginScreen from "@/screens/LoginScreen";
import EventDetailScreen from "@/screens/EventDetailScreen";
import TicketDetailScreen from "@/screens/TicketDetailScreen";
import CreateEventScreen from "@/screens/CreateEventScreen";
import PaymentScreen from "@/screens/PaymentScreen";
import PaymentSuccessScreen from "@/screens/PaymentSuccessScreen";
import EventStatsScreen from "@/screens/EventStatsScreen";

export type TicketSelection = {
  ticketTypeId: string;
  quantity: number;
  price: number;
  name: string;
};

export type RootStackParamList = {
  Login: undefined;
  MainTabs: undefined;
  EventDetail: { eventId: string };
  TicketDetail: { ticketId: string };
  CreateEvent: { eventId?: string } | undefined;
  EventStats: { eventId: string };
  Payment: { 
    eventId: string; 
    scheduleId?: string;
    ticketSelections: TicketSelection[];
    total: number;
  };
  PaymentSuccess: { ticketId: string; eventId: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootStackNavigator() {
  const { isAuthenticated, isLoading } = useAuth();
  const { theme, isDark } = useTheme();
  const screenOptions = useScreenOptions();

  if (isLoading) {
    return null;
  }

  return (
    <Stack.Navigator screenOptions={screenOptions}>
      {!isAuthenticated ? (
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false }}
        />
      ) : (
        <>
          <Stack.Screen
            name="MainTabs"
            component={MainTabNavigator}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="EventDetail"
            component={EventDetailScreen}
            options={({ navigation }) => ({
              headerTitle: "",
              headerTransparent: true,
              headerLeft: () => (
                <HeaderButton onPress={() => navigation.goBack()}>
                  <Feather name="arrow-left" size={24} color={theme.text} />
                </HeaderButton>
              ),
            })}
          />
          <Stack.Screen
            name="TicketDetail"
            component={TicketDetailScreen}
            options={({ navigation }) => ({
              headerTitle: "Your Ticket",
              headerTintColor: isDark ? "#FFF" : "#000",
              headerTransparent: false,
              headerLeft: () => (
                <HeaderButton onPress={() => navigation.goBack()}>
                  <Feather name="x" size={24} color={theme.text} />
                </HeaderButton>
              ),
              presentation: "modal",
            })}
          />
          <Stack.Screen
            name="CreateEvent"
            component={CreateEventScreen}
            options={({ navigation, route }) => ({
              headerTitle: route.params?.eventId ? "Edit Event" : "Create Event",
              presentation: "modal",
              headerLeft: () => (
                <HeaderButton onPress={() => navigation.goBack()}>
                  <Feather name="x" size={24} color={theme.text} />
                </HeaderButton>
              ),
            })}
          />
          <Stack.Screen
            name="EventStats"
            component={EventStatsScreen}
            options={({ navigation }) => ({
              headerTitle: "Event Analytics",
              headerLeft: () => (
                <HeaderButton onPress={() => navigation.goBack()}>
                  <Feather name="arrow-left" size={24} color={theme.text} />
                </HeaderButton>
              ),
            })}
          />
          <Stack.Screen
            name="Payment"
            component={PaymentScreen}
            options={({ navigation }) => ({
              headerTitle: "Checkout",
              headerLeft: () => (
                <HeaderButton onPress={() => navigation.goBack()}>
                  <Feather name="arrow-left" size={24} color={theme.text} />
                </HeaderButton>
              ),
            })}
          />
          <Stack.Screen
            name="PaymentSuccess"
            component={PaymentSuccessScreen}
            options={{
              headerShown: false,
              gestureEnabled: false,
            }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}
