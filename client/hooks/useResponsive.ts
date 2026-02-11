import { useState, useEffect } from "react";
import { Dimensions, Platform, ScaledSize } from "react-native";

export type ScreenSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface ResponsiveInfo {
  width: number;
  height: number;
  isWeb: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  screenSize: ScreenSize;
  isPortrait: boolean;
  isLandscape: boolean;
  containerMaxWidth: number;
  cardWidth: number;
  gridColumns: number;
  horizontalPadding: number;
}

const BREAKPOINTS = {
  xs: 0,
  sm: 480,
  md: 768,
  lg: 1024,
  xl: 1280,
};

function getScreenSize(width: number): ScreenSize {
  if (width >= BREAKPOINTS.xl) return "xl";
  if (width >= BREAKPOINTS.lg) return "lg";
  if (width >= BREAKPOINTS.md) return "md";
  if (width >= BREAKPOINTS.sm) return "sm";
  return "xs";
}

function getResponsiveInfo(dimensions: ScaledSize): ResponsiveInfo {
  const { width, height } = dimensions;
  const isWeb = Platform.OS === "web";
  const screenSize = getScreenSize(width);
  const isPortrait = height > width;

  const isMobile = screenSize === "xs" || screenSize === "sm";
  const isTablet = screenSize === "md";
  const isDesktop = screenSize === "lg" || screenSize === "xl";

  let containerMaxWidth = width;
  let cardWidth = width - 32;
  let gridColumns = 1;
  let horizontalPadding = 16;

  if (isWeb) {
    if (screenSize === "xl") {
      containerMaxWidth = 1200;
      cardWidth = 380;
      gridColumns = 3;
      horizontalPadding = 24;
    } else if (screenSize === "lg") {
      containerMaxWidth = 960;
      cardWidth = 340;
      gridColumns = 2;
      horizontalPadding = 24;
    } else if (screenSize === "md") {
      containerMaxWidth = 720;
      cardWidth = 320;
      gridColumns = 2;
      horizontalPadding = 20;
    } else {
      containerMaxWidth = width;
      cardWidth = width - 32;
      gridColumns = 1;
      horizontalPadding = 16;
    }
  } else {
    if (width >= 768) {
      containerMaxWidth = 720;
      cardWidth = 340;
      gridColumns = 2;
      horizontalPadding = 20;
    }
  }

  return {
    width,
    height,
    isWeb,
    isMobile,
    isTablet,
    isDesktop,
    screenSize,
    isPortrait,
    isLandscape: !isPortrait,
    containerMaxWidth,
    cardWidth,
    gridColumns,
    horizontalPadding,
  };
}

export function useResponsive(): ResponsiveInfo {
  const [dimensions, setDimensions] = useState<ScaledSize>(
    Dimensions.get("window")
  );

  useEffect(() => {
    const subscription = Dimensions.addEventListener("change", ({ window }) => {
      setDimensions(window);
    });

    return () => subscription.remove();
  }, []);

  return getResponsiveInfo(dimensions);
}

export function responsiveValue<T>(
  responsive: ResponsiveInfo,
  values: { mobile?: T; tablet?: T; desktop?: T; default: T }
): T {
  if (responsive.isDesktop && values.desktop !== undefined) return values.desktop;
  if (responsive.isTablet && values.tablet !== undefined) return values.tablet;
  if (responsive.isMobile && values.mobile !== undefined) return values.mobile;
  return values.default;
}
