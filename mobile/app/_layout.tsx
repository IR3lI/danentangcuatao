import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { ActivityIndicator, View } from 'react-native';
/**
 * Root Layout - Cấu hình điều hướng và theme cho toàn bộ app.
 * Bọc AuthProvider để quản lý xác thực, tự động chuyển hướng login/tabs.
 */

/** Theme tối tùy chỉnh cho CineStaff - màu sắc cinema */
const cineDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: '#a29bfe',
    background: '#0f1117',
    card: '#1a1d27',
    text: '#e4e6f0',
    border: '#2a2e3d',
    notification: '#ff6b6b',
  },
};

/**
 * Component điều hướng chính - xử lý chuyển hướng dựa trên trạng thái đăng nhập.
 * Chưa đăng nhập → về /login, đã đăng nhập → vào /(tabs).
 */
function RootLayoutNav() {
  const { isLoggedIn, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const inAuth = segments[0] === 'login';
    if (!isLoggedIn && !inAuth) {
      router.replace('/login');
    } else if (isLoggedIn && inAuth) {
      router.replace('/(tabs)');
    }
  }, [isLoggedIn, loading, segments]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f1117' }}>
        <ActivityIndicator size="large" color="#a29bfe" />
      </View>
    );
  }

  return (
    <ThemeProvider value={cineDarkTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
      </Stack>
      <StatusBar style="light" />
    </ThemeProvider>
  );
}

/** Entry point - bao bọc AuthProvider cho toàn app */
export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutNav />
    </AuthProvider>
  );
}
