import React, { useState } from "react";
import { View, StyleSheet, TextInput, Pressable, Image, Platform, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useAuth } from "@/context/AuthContext";
import { useResponsive, responsiveValue } from "@/hooks/useResponsive";
import { Spacing, BorderRadius } from "@/constants/theme";
import { getApiUrl } from "@/lib/query-client";

type AuthMode = "login" | "register";
type RegisterStep = "email" | "otp" | "password";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const responsive = useResponsive();
  
  const containerMaxWidth = responsiveValue(responsive, { mobile: undefined, tablet: 480, desktop: 440, default: undefined });
  const topPadding = Platform.OS === "web" ? 40 : insets.top + 20;
  const bottomPadding = Platform.OS === "web" ? 40 : insets.bottom + 20;
  
  const [mode, setMode] = useState<AuthMode>("login");
  const [registerStep, setRegisterStep] = useState<RegisterStep>("email");
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [registrationToken, setRegistrationToken] = useState("");
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const resetForm = () => {
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setOtp("");
    setName("");
    setPhone("");
    setRegistrationToken("");
    setRegisterStep("email");
    setError(null);
  };

  const switchMode = (newMode: AuthMode) => {
    resetForm();
    setMode(newMode);
  };

  const handleLogin = async () => {
    setError(null);

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address");
      triggerErrorHaptic();
      return;
    }

    if (!password) {
      setError("Please enter your password");
      triggerErrorHaptic();
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(new URL("/api/auth/login", getApiUrl()).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Login failed");
      }

      await login(data.user, data.session.access_token);
      triggerSuccessHaptic();
    } catch (err: any) {
      setError(err.message || "Something went wrong");
      triggerErrorHaptic();
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOTP = async () => {
    setError(null);

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address");
      triggerErrorHaptic();
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(new URL("/api/auth/otp/send", getApiUrl()).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.isRegistered) {
          setError("This email is already registered. Please log in instead.");
          setTimeout(() => switchMode("login"), 2000);
        } else {
          throw new Error(data.error || "Failed to send OTP");
        }
        return;
      }

      setRegisterStep("otp");
      triggerSuccessHaptic();
    } catch (err: any) {
      setError(err.message || "Something went wrong");
      triggerErrorHaptic();
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    setError(null);

    if (otp.length !== 6) {
      setError("Please enter a 6-digit code");
      triggerErrorHaptic();
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(new URL("/api/auth/otp/verify", getApiUrl()).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: otp }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Invalid OTP");
      }

      setRegistrationToken(data.registrationToken);
      setRegisterStep("password");
      triggerSuccessHaptic();
    } catch (err: any) {
      setError(err.message || "Something went wrong");
      triggerErrorHaptic();
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteRegistration = async () => {
    setError(null);

    if (!name.trim()) {
      setError("Please enter your name");
      triggerErrorHaptic();
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      triggerErrorHaptic();
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      triggerErrorHaptic();
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(new URL("/api/auth/register", getApiUrl()).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationToken,
          name: name.trim(),
          phone: phone.trim() || undefined,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Registration failed");
      }

      await login(data.user, data.session.access_token);
      triggerSuccessHaptic();
    } catch (err: any) {
      setError(err.message || "Something went wrong");
      triggerErrorHaptic();
    } finally {
      setIsLoading(false);
    }
  };

  const triggerSuccessHaptic = () => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const triggerErrorHaptic = () => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const handleBack = () => {
    if (registerStep === "otp") {
      setRegisterStep("email");
      setOtp("");
    } else if (registerStep === "password") {
      setRegisterStep("otp");
      setPassword("");
      setConfirmPassword("");
      setName("");
      setPhone("");
    }
    setError(null);
  };

  const renderLoginForm = () => (
    <>
      <View style={styles.inputContainer}>
        <ThemedText style={styles.inputLabel}>Email Address</ThemedText>
        <View style={styles.inputWrapper}>
          <Feather name="mail" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor="#9CA3AF"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            testID="input-email"
          />
        </View>
      </View>

      <View style={styles.inputContainer}>
        <ThemedText style={styles.inputLabel}>Password</ThemedText>
        <View style={styles.inputWrapper}>
          <Feather name="lock" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Enter your password"
            placeholderTextColor="#9CA3AF"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            testID="input-password"
          />
          <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
            <Feather name={showPassword ? "eye-off" : "eye"} size={20} color="#9CA3AF" />
          </Pressable>
        </View>
      </View>

      <Pressable
        onPress={handleLogin}
        disabled={isLoading}
        style={({ pressed }) => [
          styles.submitButton,
          pressed && styles.submitButtonPressed,
          isLoading && styles.submitButtonDisabled,
        ]}
        testID="button-login"
      >
        {isLoading ? (
          <ActivityIndicator color="#FFF" size="small" />
        ) : (
          <ThemedText style={styles.submitButtonText}>Log In</ThemedText>
        )}
      </Pressable>

      <View style={styles.switchModeContainer}>
        <ThemedText style={styles.switchModeText}>Don't have an account? </ThemedText>
        <Pressable onPress={() => switchMode("register")}>
          <ThemedText style={styles.switchModeLink}>Sign Up</ThemedText>
        </Pressable>
      </View>
    </>
  );

  const renderRegisterEmailStep = () => (
    <>
      <View style={styles.inputContainer}>
        <ThemedText style={styles.inputLabel}>Email Address</ThemedText>
        <View style={styles.inputWrapper}>
          <Feather name="mail" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor="#9CA3AF"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            testID="input-email"
          />
        </View>
      </View>

      <Pressable
        onPress={handleSendOTP}
        disabled={isLoading}
        style={({ pressed }) => [
          styles.submitButton,
          pressed && styles.submitButtonPressed,
          isLoading && styles.submitButtonDisabled,
        ]}
        testID="button-send-otp"
      >
        {isLoading ? (
          <ActivityIndicator color="#FFF" size="small" />
        ) : (
          <ThemedText style={styles.submitButtonText}>Send Verification Code</ThemedText>
        )}
      </Pressable>

      <View style={styles.switchModeContainer}>
        <ThemedText style={styles.switchModeText}>Already have an account? </ThemedText>
        <Pressable onPress={() => switchMode("login")}>
          <ThemedText style={styles.switchModeLink}>Log In</ThemedText>
        </Pressable>
      </View>
    </>
  );

  const renderRegisterOTPStep = () => (
    <>
      <Pressable style={styles.backButton} onPress={handleBack}>
        <Feather name="arrow-left" size={20} color="#000" />
        <ThemedText style={styles.backButtonText}>Back</ThemedText>
      </Pressable>

      <View style={styles.otpSentContainer}>
        <Feather name="mail" size={24} color="#00C853" />
        <ThemedText style={styles.otpSentText}>
          We sent a 6-digit code to
        </ThemedText>
        <ThemedText style={styles.otpEmail}>{email}</ThemedText>
      </View>

      <View style={styles.inputContainer}>
        <ThemedText style={styles.inputLabel}>Enter Verification Code</ThemedText>
        <View style={styles.inputWrapper}>
          <Feather name="hash" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={[styles.input, styles.otpInput]}
            placeholder="------"
            placeholderTextColor="#CCC"
            value={otp}
            onChangeText={(text) => setOtp(text.replace(/[^0-9]/g, "").slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
            testID="input-otp"
          />
        </View>
      </View>

      <Pressable
        onPress={handleVerifyOTP}
        disabled={isLoading || otp.length !== 6}
        style={({ pressed }) => [
          styles.submitButton,
          pressed && styles.submitButtonPressed,
          (isLoading || otp.length !== 6) && styles.submitButtonDisabled,
        ]}
        testID="button-verify-otp"
      >
        {isLoading ? (
          <ActivityIndicator color="#FFF" size="small" />
        ) : (
          <ThemedText style={styles.submitButtonText}>Verify Email</ThemedText>
        )}
      </Pressable>

      <Pressable onPress={handleSendOTP} disabled={isLoading} style={styles.resendButton}>
        <ThemedText style={styles.resendText}>
          Didn't receive the code? <ThemedText style={styles.resendTextBold}>Resend</ThemedText>
        </ThemedText>
      </Pressable>
    </>
  );

  const renderRegisterPasswordStep = () => (
    <>
      <Pressable style={styles.backButton} onPress={handleBack}>
        <Feather name="arrow-left" size={20} color="#000" />
        <ThemedText style={styles.backButtonText}>Back</ThemedText>
      </Pressable>

      <View style={styles.welcomeContainer}>
        <Feather name="check-circle" size={32} color="#00C853" />
        <ThemedText style={styles.welcomeTitle}>Email Verified!</ThemedText>
        <ThemedText style={styles.welcomeText}>
          Now set up your account to get started
        </ThemedText>
      </View>

      <View style={styles.inputContainer}>
        <ThemedText style={styles.inputLabel}>Full Name *</ThemedText>
        <View style={styles.inputWrapper}>
          <Feather name="user" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Enter your full name"
            placeholderTextColor="#9CA3AF"
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            autoFocus
            testID="input-name"
          />
        </View>
      </View>

      <View style={styles.inputContainer}>
        <ThemedText style={styles.inputLabel}>Phone Number (Optional)</ThemedText>
        <View style={styles.inputWrapper}>
          <Feather name="phone" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Enter your phone number"
            placeholderTextColor="#9CA3AF"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            testID="input-phone"
          />
        </View>
      </View>

      <View style={styles.inputContainer}>
        <ThemedText style={styles.inputLabel}>Password *</ThemedText>
        <View style={styles.inputWrapper}>
          <Feather name="lock" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Create a password (min 6 characters)"
            placeholderTextColor="#9CA3AF"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            testID="input-password"
          />
          <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
            <Feather name={showPassword ? "eye-off" : "eye"} size={20} color="#9CA3AF" />
          </Pressable>
        </View>
      </View>

      <View style={styles.inputContainer}>
        <ThemedText style={styles.inputLabel}>Confirm Password *</ThemedText>
        <View style={styles.inputWrapper}>
          <Feather name="lock" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Confirm your password"
            placeholderTextColor="#9CA3AF"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showPassword}
            testID="input-confirm-password"
          />
        </View>
      </View>

      <Pressable
        onPress={handleCompleteRegistration}
        disabled={isLoading || !name.trim() || password.length < 6}
        style={({ pressed }) => [
          styles.submitButton,
          pressed && styles.submitButtonPressed,
          (isLoading || !name.trim() || password.length < 6) && styles.submitButtonDisabled,
        ]}
        testID="button-complete-registration"
      >
        {isLoading ? (
          <ActivityIndicator color="#FFF" size="small" />
        ) : (
          <ThemedText style={styles.submitButtonText}>Create Account</ThemedText>
        )}
      </Pressable>
    </>
  );

  return (
    <View style={styles.container}>
      <KeyboardAwareScrollViewCompat
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: topPadding + Spacing["4xl"],
            paddingBottom: bottomPadding + Spacing["4xl"],
            maxWidth: containerMaxWidth,
            alignSelf: containerMaxWidth ? "center" : undefined,
            width: containerMaxWidth ? "100%" : undefined,
          },
        ]}
      >
        <View style={styles.logoContainer}>
          <View style={styles.logoWrapper}>
            <Image
              source={require("../../assets/images/icon.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <ThemedText style={styles.appName}>TicketFlow</ThemedText>
          <ThemedText style={styles.tagline}>
            {mode === "login" && "Sign in to your account"}
            {mode === "register" && registerStep === "email" && "Create a new account"}
            {mode === "register" && registerStep === "otp" && "Verify your email"}
            {mode === "register" && registerStep === "password" && "Complete your profile"}
          </ThemedText>
        </View>

        <View style={styles.formContainer}>
          {error ? (
            <View style={styles.errorContainer}>
              <Feather name="alert-circle" size={16} color="#DC2626" />
              <ThemedText style={styles.errorText}>{error}</ThemedText>
            </View>
          ) : null}

          {mode === "login" && renderLoginForm()}
          {mode === "register" && registerStep === "email" && renderRegisterEmailStep()}
          {mode === "register" && registerStep === "otp" && renderRegisterOTPStep()}
          {mode === "register" && registerStep === "password" && renderRegisterPasswordStep()}
        </View>

        <ThemedText style={styles.termsText}>
          By continuing, you agree to our Terms of Service and Privacy Policy
        </ThemedText>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: Spacing["4xl"],
  },
  logoWrapper: {
    width: 88,
    height: 88,
    borderRadius: 24,
    backgroundColor: "#000000",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xl,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  logo: {
    width: 52,
    height: 52,
  },
  appName: {
    fontSize: 36,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: Spacing.xs,
    letterSpacing: -0.8,
    fontFamily: "Poppins_700Bold",
  },
  tagline: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
  },
  formContainer: {
    marginBottom: Spacing["2xl"],
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  backButtonText: {
    fontSize: 16,
    color: "#1A1A1A",
    fontFamily: "Inter_500Medium",
  },
  otpSentContainer: {
    alignItems: "center",
    marginBottom: Spacing.xl,
    padding: Spacing.lg,
    backgroundColor: "#FFF7ED",
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: "#FFEDD5",
  },
  otpSentText: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: Spacing.sm,
    fontFamily: "Inter_400Regular",
  },
  otpEmail: {
    fontSize: 16,
    fontWeight: "600",
    color: "#000000",
    marginTop: Spacing.xs,
    fontFamily: "Inter_600SemiBold",
  },
  welcomeContainer: {
    alignItems: "center",
    marginBottom: Spacing.xl,
    padding: Spacing.lg,
    backgroundColor: "#FFF7ED",
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: "#FFEDD5",
  },
  welcomeTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1A1A1A",
    marginTop: Spacing.md,
    fontFamily: "Poppins_600SemiBold",
  },
  welcomeText: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: Spacing.xs,
    textAlign: "center",
    fontFamily: "Inter_400Regular",
  },
  inputContainer: {
    marginBottom: Spacing.lg,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#1A1A1A",
    marginBottom: Spacing.sm,
    fontFamily: "Inter_500Medium",
  },
  inputWrapper: {
    height: 52,
    backgroundColor: "#F8F9FA",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    flexDirection: "row",
    alignItems: "center",
  },
  inputIcon: {
    marginLeft: Spacing.lg,
    marginRight: Spacing.sm,
  },
  eyeIcon: {
    padding: Spacing.md,
  },
  input: {
    flex: 1,
    height: "100%",
    paddingRight: Spacing.lg,
    fontSize: 16,
    color: "#1A1A1A",
    fontFamily: "Inter_400Regular",
  },
  otpInput: {
    fontSize: 24,
    letterSpacing: 8,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  errorText: {
    color: "#DC2626",
    fontSize: 14,
    flex: 1,
    fontFamily: "Inter_400Regular",
  },
  submitButton: {
    height: 54,
    backgroundColor: "#000000",
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.sm,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonPressed: {
    opacity: 0.85,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  switchModeContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: Spacing.xl,
  },
  switchModeText: {
    color: "#6B7280",
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  switchModeLink: {
    color: "#000000",
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  resendButton: {
    marginTop: Spacing.xl,
    alignItems: "center",
  },
  resendText: {
    color: "#6B7280",
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  resendTextBold: {
    color: "#000000",
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  termsText: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    lineHeight: 20,
    fontFamily: "Inter_400Regular",
  },
});
