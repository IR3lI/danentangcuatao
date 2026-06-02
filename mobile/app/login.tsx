import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../contexts/AuthContext';
import { loginSchema, type LoginFormData } from '../lib/schemas';
import { FormInput, GradientButton } from '../components/FormComponents';

/**
 * Màn hình đăng nhập - Hiển thị form email/mật khẩu.
 * Sử dụng AuthContext để gọi API đăng nhập và tự động chuyển hướng khi thành công.
 */
export default function LoginScreen() {
  const [apiError, setApiError] = useState('');
  const { login } = useAuth();
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  const { control, handleSubmit, formState: { isSubmitting } } = useForm<any>({
    // @ts-ignore
    resolver: zodResolver(loginSchema) as any,
    defaultValues: { email: '', password: '' },
  });

  /** Gửi form đăng nhập - gọi hàm login từ context và hiển thị lỗi nếu có */
  const onSubmit = async (data: any) => {
    setApiError('');
    const result = await login(data.email, data.password);
    if (!result.success) {
      setApiError(result.message || 'Đăng nhập thất bại');
      Animated.sequence([
        Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 0, duration: 200, delay: 3000, useNativeDriver: true })
      ]).start();
    }
  };

  return (
    <View style={s.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.inner}>
        <LinearGradient colors={['#6c5ce7', '#a29bfe']} style={s.logo}>
          <Ionicons name="film" size={36} color="#fff" />
        </LinearGradient>
        <Text style={s.title}>CineStaff</Text>
        <Text style={s.subtitle}>Ứng dụng nhân viên rạp</Text>

        <View style={s.formWrapper}>
          <FormInput
            control={control}
            name="email"
            placeholder="Email"
            icon="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <FormInput
            control={control}
            name="password"
            placeholder="Mật khẩu"
            icon="lock-closed-outline"
            secureTextEntry
          />

          {apiError ? (
            <Animated.View style={[s.apiErrorContainer, { opacity: fadeAnim }]}>
              <Ionicons name="warning" size={16} color="#ff6b6b" />
              <Text style={s.apiErrorText}>{apiError}</Text>
            </Animated.View>
          ) : <View style={{ height: 16 }} />}

          <GradientButton
            onPress={handleSubmit(onSubmit)}
            label="Đăng nhập"
            loading={isSubmitting}
            style={{ width: '100%', marginTop: 8 }}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117', justifyContent: 'center' },
  inner: { paddingHorizontal: 32, alignItems: 'center' },
  logo: {
    width: 80, height: 80, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
    shadowColor: '#6c5ce7', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4, shadowRadius: 16, elevation: 10
  },
  title: { fontSize: 30, fontWeight: '800', color: '#a29bfe', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#8b8fa3', marginBottom: 36 },
  formWrapper: { width: '100%', maxWidth: 400 },
  apiErrorContainer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: 'rgba(255,107,107,0.1)', paddingVertical: 10, paddingHorizontal: 16,
    borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,107,107,0.2)',
    marginVertical: 12,
  },
  apiErrorText: { color: '#ff6b6b', fontSize: 13, fontWeight: '600' },
});

