import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { ArrowLeft, User, Lock, Check } from 'phosphor-react-native';
import { colors, gradients, glow, alpha } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { useConfirmation } from '@/hooks/useConfirmation';
import ConfirmationModal from '@/components/ConfirmationModal';
import { ApiError } from '@/lib/api';

export default function EditProfileScreen() {
  const { user, updateUsername, changePassword } = useAuth();
  const { confirmationState, showConfirmation, hideConfirmation } = useConfirmation();

  const [username, setUsername] = useState(user?.username || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const ok = (msg: string) => showConfirmation('Success', msg, () => {}, 'success', 'OK', '');
  const warn = (msg: string) => showConfirmation('Error', msg, () => {}, 'warning', 'OK', '');

  const saveName = async () => {
    const name = username.trim();
    if (!name) return warn('Display name cannot be empty.');
    if (name === user?.username) return;
    setSavingName(true);
    try {
      await updateUsername(name);
      ok('Your display name has been updated.');
    } catch (e) {
      warn(e instanceof ApiError ? e.message : 'Could not update your name. Please try again.');
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async () => {
    if (!currentPw || !newPw || !confirmPw) return warn('Please fill in all password fields.');
    if (newPw.length < 8) return warn('New password must be at least 8 characters.');
    if (newPw !== confirmPw) return warn('New passwords do not match.');
    setSavingPw(true);
    try {
      await changePassword(currentPw, newPw);
      setCurrentPw(''); setNewPw(''); setConfirmPw('');
      ok('Your password has been changed.');
    } catch (e) {
      warn(e instanceof ApiError ? e.message : 'Could not change your password. Please try again.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <LinearGradient colors={gradients.screen} className="flex-1" start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <StatusBar style="light" />
      <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
        <View className="flex-row items-center px-5 pt-3 pb-3">
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.push('/(tabs)/profile'))}
            className="w-10 h-10 rounded-full justify-center items-center"
            style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
          >
            <ArrowLeft size={20} color={colors.text} weight="bold" />
          </TouchableOpacity>
          <Text className="font-bold text-xl ml-3" style={{ color: colors.text }}>Edit Profile</Text>
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
          <ScrollView className="flex-1 px-5" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            {/* Display name */}
            <Section title="Display Name" icon={User}>
              <Input value={username} onChangeText={setUsername} placeholder="Display name" />
              <SaveButton label="Save Name" onPress={saveName} loading={savingName} disabled={username.trim() === user?.username} />
            </Section>

            {/* Password */}
            <Section title="Change Password" icon={Lock}>
              <Input value={currentPw} onChangeText={setCurrentPw} placeholder="Current password" secureTextEntry />
              <Input value={newPw} onChangeText={setNewPw} placeholder="New password (min 8 chars)" secureTextEntry />
              <Input value={confirmPw} onChangeText={setConfirmPw} placeholder="Confirm new password" secureTextEntry />
              <SaveButton label="Update Password" onPress={savePassword} loading={savingPw} />
            </Section>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <ConfirmationModal
        visible={confirmationState.visible}
        onClose={hideConfirmation}
        onConfirm={confirmationState.onConfirm}
        title={confirmationState.title}
        message={confirmationState.message}
        type={confirmationState.type}
        confirmText={confirmationState.confirmText}
        cancelText={confirmationState.cancelText}
      />
    </LinearGradient>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  return (
    <View className="mt-5 rounded-2xl p-5" style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
      <View className="flex-row items-center mb-4">
        <View className="w-9 h-9 rounded-xl items-center justify-center mr-3" style={{ backgroundColor: alpha(colors.teal, 0.16) }}>
          <Icon size={18} color={colors.teal} weight="fill" />
        </View>
        <Text className="font-bold text-lg" style={{ color: colors.text }}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function Input(props: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      {...props}
      placeholderTextColor={colors.textMuted}
      autoCapitalize="none"
      className="rounded-xl px-4 py-3.5 mb-3 text-base"
      style={{ backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, color: colors.text }}
    />
  );
}

function SaveButton({ label, onPress, loading, disabled }: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={loading || disabled}
      activeOpacity={0.9}
      className="rounded-xl py-3.5 flex-row items-center justify-center mt-1"
      style={{ backgroundColor: colors.teal, opacity: loading || disabled ? 0.5 : 1, ...glow(colors.teal, 0.35, 12) }}
    >
      {loading ? (
        <ActivityIndicator color={colors.void} />
      ) : (
        <>
          <Check size={18} color={colors.void} weight="bold" />
          <Text numberOfLines={1} className="font-bold text-base ml-2" style={{ color: colors.void }}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}
