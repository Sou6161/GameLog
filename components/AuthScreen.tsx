import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  LayoutAnimation,
  UIManager,
  Image as RNImage,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GameController, EnvelopeSimple, Lock, User, ArrowRight, ShieldCheck, CaretDown, X } from 'phosphor-react-native';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/authService';
import { colors, glow, alpha } from '@/constants/theme';

const SECURITY_QUESTIONS = [
  'What was the name of your first pet?',
  'What was the first video game you ever played?',
  'What city were you born in?',
  'What was your childhood nickname?',
  "What is your mother's maiden name?",
  'What was the make of your first phone?',
];

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const BACKGROUNDS = [
  'https://www.ytechb.com/wp-content/uploads/2023/12/GTA-6-Wallpaper-1-YTECHB.webp',
  'https://wallpapers.com/images/hd/god-of-war-ragnarok-fierce-battle-4w87svqna0kscg9k.jpg',
  'https://i.pinimg.com/736x/b3/12/3b/b3123b9bf6acc15205794996b0fc2659.jpg',
  'https://i.pinimg.com/736x/d2/95/e8/d295e8e12d8bb09e97bf98b9b082f047.jpg',
  'https://www.chromethemer.com/wallpapers/phone/images/640/last-of-us.png',
  'https://i.pinimg.com/736x/5d/0d/0a/5d0d0a137a41d7c312a06598c98d8359.jpg',
];

export function AuthScreen() {
  const { user, login, register } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Signup security question (for email-free password recovery).
  const [securityQuestion, setSecurityQuestion] = useState(SECURITY_QUESTIONS[0]);
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [showQuestionPicker, setShowQuestionPicker] = useState(false);
  const [showReset, setShowReset] = useState(false);

  const loggedInUser = user ? { name: user.username } : null;
  const accent = isLogin ? colors.teal : colors.coral;

  // ---- Bulletproof crossfading background -------------------------------
  // Two persistent image layers over a permanent gradient base, so a slow or
  // broken remote image degrades to a premium gradient instead of going blank.
  const [srcA, setSrcA] = useState(BACKGROUNDS[0]);
  const [srcB, setSrcB] = useState(BACKGROUNDS[1]);
  const opacityA = useRef(new Animated.Value(1)).current;
  const opacityB = useRef(new Animated.Value(0)).current;
  const showingA = useRef(true);          // which layer is currently visible
  const visibleIdx = useRef(0);           // index shown on the visible layer
  const incomingLayer = useRef<'A' | 'B'>('B');
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Prefetch everything up front so swaps are instant and reliable.
  useEffect(() => {
    BACKGROUNDS.forEach((uri) => RNImage.prefetch(uri).catch(() => {}));
  }, []);

  const crossfade = (toLayer: 'A' | 'B', nextIdx: number) => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    const fadeIn = toLayer === 'A' ? opacityA : opacityB;
    const fadeOut = toLayer === 'A' ? opacityB : opacityA;
    Animated.parallel([
      Animated.timing(fadeIn, { toValue: 1, duration: 1100, useNativeDriver: true }),
      Animated.timing(fadeOut, { toValue: 0, duration: 1100, useNativeDriver: true }),
    ]).start(() => {
      showingA.current = toLayer === 'A';
      visibleIdx.current = nextIdx;
    });
  };

  const advance = () => {
    const nextIdx = (visibleIdx.current + 1) % BACKGROUNDS.length;
    const target: 'A' | 'B' = showingA.current ? 'B' : 'A';
    incomingLayer.current = target;
    if (target === 'A') setSrcA(BACKGROUNDS[nextIdx]);
    else setSrcB(BACKGROUNDS[nextIdx]);
    // Fallback: if onLoad never fires (cache hit or a silent failure), fade anyway.
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => crossfade(target, nextIdx), 1500);
  };

  const onLayerLoad = (layer: 'A' | 'B') => {
    if (layer !== incomingLayer.current) return;
    const nextIdx = (visibleIdx.current + 1) % BACKGROUNDS.length;
    crossfade(layer, nextIdx);
  };

  // If an incoming image fails, skip straight to the next one — never get stuck.
  const onLayerError = (layer: 'A' | 'B') => {
    if (layer !== incomingLayer.current) return;
    const skipIdx = (visibleIdx.current + 2) % BACKGROUNDS.length;
    if (layer === 'A') setSrcA(BACKGROUNDS[skipIdx]);
    else setSrcB(BACKGROUNDS[skipIdx]);
  };

  useEffect(() => {
    const t = setInterval(advance, 6000);
    return () => {
      clearInterval(t);
      if (settleTimer.current) clearTimeout(settleTimer.current);
    };
  }, []);

  // ---- Title shimmer ----------------------------------------------------
  const titleGlow = useRef(new Animated.Value(0.85)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(titleGlow, { toValue: 1, duration: 1600, useNativeDriver: true }),
        Animated.timing(titleGlow, { toValue: 0.85, duration: 1600, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const toggleMode = () => {
    LayoutAnimation.configureNext(LayoutAnimation.create(280, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
    setError('');
    setIsLogin((v) => !v);
  };

  const onSubmit = async () => {
    setError('');
    if (!email.trim() || !password || (!isLogin && !name.trim())) {
      setError('Please fill in all fields.');
      return;
    }
    if (!isLogin && !securityAnswer.trim()) {
      setError('Please answer your security question (used to recover your password).');
      return;
    }
    setSubmitting(true);
    try {
      if (isLogin) await login(email.trim(), password);
      else await register(email.trim(), password, name.trim(), securityQuestion, securityAnswer.trim());
      // On success the auth gate swaps this screen out.
    } catch (e: any) {
      setError(e?.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1" style={{ backgroundColor: colors.void }}>
      {/* Permanent premium gradient base — the screen is never blank. */}
      <LinearGradient
        colors={['#0B1A20', '#06090D', '#0A1016']}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        className="absolute inset-0"
      />

      {/* Crossfading game-art layers */}
      <Animated.Image
        source={{ uri: srcA }}
        className="absolute inset-0 w-full h-full"
        style={{ opacity: opacityA }}
        onLoad={() => onLayerLoad('A')}
        onError={() => onLayerError('A')}
        resizeMode="cover"
      />
      <Animated.Image
        source={{ uri: srcB }}
        className="absolute inset-0 w-full h-full"
        style={{ opacity: opacityB }}
        onLoad={() => onLayerLoad('B')}
        onError={() => onLayerError('B')}
        resizeMode="cover"
      />

      {/* Cinematic scrims: darken top & bottom, tint toward the void. */}
      <LinearGradient
        colors={['rgba(6,9,13,0.55)', 'rgba(6,9,13,0.25)', 'rgba(6,9,13,0.92)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        className="absolute inset-0"
      />
      <LinearGradient
        colors={['rgba(0,0,0,0)', alpha(colors.void, 0.9)]}
        start={{ x: 0.5, y: 0.35 }}
        end={{ x: 0.5, y: 1 }}
        className="absolute left-0 right-0 bottom-0 h-1/2"
      />

      <KeyboardAvoidingView
        behavior="padding"
        className="flex-1"
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand */}
          <View className="items-center mb-8">
            <Animated.View style={{ opacity: titleGlow }}>
              <View
                className="w-16 h-16 rounded-2xl items-center justify-center mb-4"
                style={{ backgroundColor: colors.teal, ...glow(colors.teal, 0.55, 22) }}
              >
                <GameController size={32} color={colors.void} weight="fill" />
              </View>
            </Animated.View>
            <Text className="font-[Audiowide_400Regular] text-[38px]" style={{ color: '#EAF2F6' }}>
              GameLog
            </Text>
            <Text className="mt-2 text-[13px] tracking-[2px]" style={{ color: colors.textDim }}>
              {loggedInUser ? `WELCOME BACK, ${loggedInUser.name.toUpperCase()}` : 'TRACK  •  DISCOVER  •  SHARE'}
            </Text>
          </View>

          {/* Card */}
          <View
            className="rounded-3xl overflow-hidden"
            style={{ borderWidth: 1, borderColor: alpha(accent, 0.35), ...glow(accent, 0.25, 30) }}
          >
            <LinearGradient
              colors={['rgba(12,18,26,0.92)', 'rgba(7,11,17,0.96)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              className="p-6"
            >
              <Text className="font-bold text-2xl mb-1" style={{ color: colors.text }}>
                {isLogin ? 'Welcome back' : 'Create your account'}
              </Text>
              <Text className="text-sm mb-6" style={{ color: colors.textMuted }}>
                {isLogin ? 'Sign in to continue your gaming journey.' : 'Join and start tracking your games.'}
              </Text>

              {/* Name (sign up only) */}
              {!isLogin && (
                <Field icon={User} placeholder="Display name" value={name} onChangeText={setName} accent={accent} />
              )}
              <Field icon={EnvelopeSimple} placeholder="Email" value={email} onChangeText={setEmail} accent={accent} keyboardType="email-address" />
              <Field icon={Lock} placeholder="Password" value={password} onChangeText={setPassword} accent={accent} secureTextEntry last={isLogin} />

              {/* Security question (sign up only) — lets us recover the password
                  without email. */}
              {!isLogin && (
                <>
                  <TouchableOpacity
                    onPress={() => setShowQuestionPicker(true)}
                    className="flex-row items-center rounded-2xl px-4 py-3.5 mb-3"
                    style={{ backgroundColor: 'rgba(3,7,13,0.85)', borderWidth: 1, borderColor: colors.border }}
                  >
                    <ShieldCheck size={18} color={colors.textMuted} weight="bold" />
                    <Text className="flex-1 text-sm ml-3" style={{ color: colors.text }} numberOfLines={1}>{securityQuestion}</Text>
                    <CaretDown size={16} color={colors.textMuted} weight="bold" />
                  </TouchableOpacity>
                  <Field icon={Lock} placeholder="Your answer" value={securityAnswer} onChangeText={setSecurityAnswer} accent={accent} last />
                </>
              )}

              {isLogin && (
                <TouchableOpacity onPress={() => setShowReset(true)} className="self-end -mt-1 mb-2 py-1">
                  <Text className="text-xs font-semibold" style={{ color: colors.textDim }}>Forgot password?</Text>
                </TouchableOpacity>
              )}

              {/* Error */}
              {!!error && (
                <View className="flex-row items-center mt-1 mb-3 px-3 py-2 rounded-xl" style={{ backgroundColor: alpha(colors.red, 0.12), borderWidth: 1, borderColor: alpha(colors.red, 0.4) }}>
                  <Text className="text-xs flex-1" style={{ color: '#FCA5A5' }}>{error}</Text>
                </View>
              )}

              {/* Submit */}
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={onSubmit}
                disabled={submitting}
                className="rounded-2xl overflow-hidden mt-2"
                style={{ opacity: submitting ? 0.85 : 1, ...glow(accent, 0.4, 16) }}
              >
                <LinearGradient
                  colors={isLogin ? [colors.tealBright, colors.teal] : ['#FF9472', colors.coral]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  className="flex-row items-center justify-center py-4"
                >
                  {submitting ? (
                    <ActivityIndicator color={colors.void} />
                  ) : (
                    <>
                      <Text numberOfLines={1} className="font-bold text-base mr-2" style={{ color: colors.void }}>
                        {isLogin ? 'Sign In' : 'Create Account'}
                      </Text>
                      <ArrowRight size={18} color={colors.void} weight="bold" />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Full-width divider line */}
              <View className="h-px my-5" style={{ backgroundColor: colors.border }} />

              {/* Toggle — full sentence, centered, allowed to wrap so it always
                  shows completely (no shrink-wrap truncation). */}
              <TouchableOpacity onPress={toggleMode} activeOpacity={0.8} className="py-1 px-2">
                <Text className="text-sm text-center" style={{ color: colors.textMuted, alignSelf: 'stretch' }}>
                  {isLogin ? "Don't have an account? " : 'Already have an account? '}
                  <Text className="font-bold" style={{ color: accent }}>
                    {isLogin ? 'Create one' : 'Sign in'}
                  </Text>
                </Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Security question picker (signup) */}
      <Modal visible={showQuestionPicker} transparent animationType="fade" onRequestClose={() => setShowQuestionPicker(false)}>
        <TouchableOpacity activeOpacity={1} onPress={() => setShowQuestionPicker(false)} className="flex-1 justify-center items-center px-6" style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}>
          <View className="w-full rounded-3xl overflow-hidden" style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <Text className="font-bold text-base px-5 pt-5 pb-2" style={{ color: colors.text }}>Choose a security question</Text>
            {SECURITY_QUESTIONS.map((q) => (
              <TouchableOpacity
                key={q}
                onPress={() => { setSecurityQuestion(q); setShowQuestionPicker(false); }}
                className="px-5 py-3.5 flex-row items-center"
                style={{ borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: q === securityQuestion ? alpha(colors.teal, 0.1) : 'transparent' }}
              >
                <Text className="flex-1 text-sm" style={{ color: q === securityQuestion ? colors.tealBright : colors.textDim }}>{q}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Forgot password via security question */}
      <SecurityResetModal
        visible={showReset}
        accent={colors.teal}
        initialEmail={email}
        onClose={() => setShowReset(false)}
        onDone={(resetEmail) => {
          setShowReset(false);
          setIsLogin(true);
          setEmail(resetEmail);
          setPassword('');
          setError('');
        }}
      />
    </View>
  );
}

// Forgot-password: enter email → we return your security question → answer it +
// choose a new password. No email involved.
function SecurityResetModal({
  visible,
  accent,
  initialEmail,
  onClose,
  onDone,
}: {
  visible: boolean;
  accent: string;
  initialEmail: string;
  onClose: () => void;
  onDone: (email: string) => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState(initialEmail);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [newPw, setNewPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (visible) {
      setStep(1); setEmail(initialEmail); setQuestion(''); setAnswer(''); setNewPw(''); setErr('');
    }
  }, [visible]);

  const fetchQuestion = async () => {
    if (!email.trim()) return setErr('Enter your email.');
    setBusy(true); setErr('');
    try {
      const q = await authService.getSecurityQuestion(email.trim());
      setQuestion(q);
      setStep(2);
    } catch (e: any) {
      setErr(e?.message || 'Could not find that account.');
    } finally {
      setBusy(false);
    }
  };

  const doReset = async () => {
    if (!answer.trim() || !newPw) return setErr('Enter your answer and a new password.');
    if (newPw.length < 8) return setErr('New password must be at least 8 characters.');
    setBusy(true); setErr('');
    try {
      await authService.resetPassword(email.trim(), answer.trim(), newPw);
      onDone(email.trim());
    } catch (e: any) {
      setErr(e?.message || 'Could not reset your password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 justify-center items-center px-6" style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}>
        <View className="w-full rounded-3xl p-6" style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <View className="flex-row items-center justify-between mb-1">
            <Text className="font-bold text-xl" style={{ color: colors.text }}>Reset password</Text>
            <TouchableOpacity onPress={onClose} className="w-8 h-8 rounded-full items-center justify-center" style={{ backgroundColor: colors.elevated }}>
              <X size={16} color={colors.text} weight="bold" />
            </TouchableOpacity>
          </View>
          <Text className="text-sm mb-5" style={{ color: colors.textMuted }}>
            {step === 1 ? 'Enter your account email to see your security question.' : 'Answer your security question and set a new password.'}
          </Text>

          {step === 1 ? (
            <ModalField icon={EnvelopeSimple} placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
          ) : (
            <>
              <View className="rounded-2xl px-4 py-3 mb-3" style={{ backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border }}>
                <Text className="text-xs mb-0.5" style={{ color: colors.textMuted }}>Security question</Text>
                <Text className="text-sm" style={{ color: colors.text }}>{question}</Text>
              </View>
              <ModalField icon={ShieldCheck} placeholder="Your answer" value={answer} onChangeText={setAnswer} />
              <ModalField icon={Lock} placeholder="New password (min 8 chars)" value={newPw} onChangeText={setNewPw} secureTextEntry />
            </>
          )}

          {!!err && <Text className="text-xs mb-3" style={{ color: '#FCA5A5' }}>{err}</Text>}

          <TouchableOpacity
            onPress={step === 1 ? fetchQuestion : doReset}
            disabled={busy}
            activeOpacity={0.9}
            className="rounded-2xl py-4 items-center mt-1"
            style={{ backgroundColor: accent, opacity: busy ? 0.7 : 1 }}
          >
            {busy ? (
              <ActivityIndicator color={colors.void} />
            ) : (
              <Text className="font-bold text-base" style={{ color: colors.void }}>
                {step === 1 ? 'Continue' : 'Reset password'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function ModalField({ icon: Icon, ...props }: { icon: any } & React.ComponentProps<typeof TextInput>) {
  return (
    <View className="flex-row items-center rounded-2xl px-4 mb-3" style={{ backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border }}>
      <Icon size={18} color={colors.textMuted} weight="bold" />
      <TextInput
        {...props}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        className="flex-1 py-4 px-3 text-base"
        style={{ color: colors.text }}
      />
    </View>
  );
}

// A labelled input with a leading icon. Border colour only reacts to focus
// (no elevation change) to avoid Android re-layout blurring the field.
function Field({
  icon: Icon,
  accent,
  last,
  ...props
}: {
  icon: any;
  accent: string;
  last?: boolean;
} & React.ComponentProps<typeof TextInput>) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      className={`flex-row items-center rounded-2xl px-4 ${last ? 'mb-4' : 'mb-3'}`}
      style={{
        backgroundColor: 'rgba(3,7,13,0.85)',
        borderWidth: 1,
        borderColor: focused ? accent : colors.border,
      }}
    >
      <Icon size={18} color={focused ? accent : colors.textMuted} weight="bold" />
      <TextInput
        {...props}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        className="flex-1 py-4 px-3 text-base"
        style={{ color: colors.text }}
      />
    </View>
  );
}
