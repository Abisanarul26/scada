'use client';

import { useState, useEffect, useMemo, ForwardRefExoticComponent, RefAttributes, useCallback } from 'react';
import Image, { StaticImageData } from 'next/image';
import { useRouter } from 'next/navigation';
import { useForm, UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { LogIn, Mail, Lock, Loader2, AlertCircle, Users, Eye, EyeOff, Sun, Moon, Zap, LucideProps, Settings2, ShieldCheck, KeyRound, CircleDotDashed, CheckCircle, Sparkles, ArrowRight, Activity } from 'lucide-react';
import { useTheme } from 'next-themes';

import { isOnboardingComplete, saveOnboardingData } from '@/lib/idb-store';
import { APP_NAME, APP_AUTHOR, VERSION } from '@/config/constants';
import { AppLogo } from '@/app/onboarding/AppLogo';
import { User, UserRole } from '@/types/auth';
import { useAppStore } from '@/stores/appStore';
import { logActivity } from '@/lib/activityLog';
import React from 'react';
import { useWebSocket } from '@/hooks/useWebSocketListener';
import { ConnectivityBar } from '@/app/components/dashboard/ConnectivityBar';
import { FlipWords } from '@/components/ui/flip-words';
import { AiStatusBanner } from '@/components/ai/AIStatusBanner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { AIChatCard } from '@/components/AIChatCard';
import { useConfig } from '@/app/providers/ConfigContext';

// Background images
import bg1 from "@/img/solar_bg00001.jpg";
import bg2 from "@/img/solar_bg00002.jpg";
import bg3 from "@/img/solar_bg00003.jpg";
import bg4 from "@/img/solar_bg00004.jpg";
import bg5 from "@/img/solar_bg00005.jpg";
import bg6 from "@/img/solar_bg00006.jpg";

const imageUrls: StaticImageData[] = [bg1, bg2, bg3, bg4, bg5, bg6];

// --- DYNAMIC THEMING ---
type ThemeColor = 'amber' | 'blue' | 'emerald' | 'rose' | 'violet' | 'cyan';

interface ThemePalette {
  name: ThemeColor;
  text: string;           // Base text color for icons/accents (e.g. text-amber-500)
  textDark: string;       // Darker text for light mode (e.g. text-amber-600)
  textLight: string;      // Lighter accent for dark mode (e.g. text-amber-400)
  bg: string;             // Background color (e.g. bg-amber-500)
  bgLight: string;        // Light background (e.g. bg-amber-500/10)
  border: string;             // Border color (e.g. border-amber-500/20)
  borderFocus: string;    // Focus border (e.g. focus:border-amber-500/50)
  ringFocus: string;      // Focus ring (e.g. ring-amber-500/10)
  gradientFrom: string;   // Gradient start (e.g. from-amber-500)
  gradientTo: string;     // Gradient end (e.g. to-orange-600)
  iconColor: string;      // Specific for icons (text-amber-500)
  shadow: string;         // Shadow color (shadow-amber-900/20)
}

const THEMES: Record<ThemeColor, ThemePalette> = {
  amber: {
    name: 'amber',
    text: 'text-amber-500', textDark: 'text-amber-600', textLight: 'text-amber-400',
    bg: 'bg-amber-500', bgLight: 'bg-amber-500/10',
    border: 'border-amber-500/20', borderFocus: 'focus:border-amber-500/50', ringFocus: 'ring-amber-500/10',
    gradientFrom: 'from-amber-500', gradientTo: 'to-orange-600',
    iconColor: 'text-amber-500', shadow: 'shadow-amber-900/20'
  },
  blue: {
    name: 'blue',
    text: 'text-blue-500', textDark: 'text-blue-600', textLight: 'text-blue-400',
    bg: 'bg-blue-500', bgLight: 'bg-blue-500/10',
    border: 'border-blue-500/20', borderFocus: 'focus:border-blue-500/50', ringFocus: 'ring-blue-500/10',
    gradientFrom: 'from-blue-500', gradientTo: 'to-indigo-600',
    iconColor: 'text-blue-500', shadow: 'shadow-blue-900/20'
  },
  emerald: {
    name: 'emerald',
    text: 'text-emerald-500', textDark: 'text-emerald-600', textLight: 'text-emerald-400',
    bg: 'bg-emerald-500', bgLight: 'bg-emerald-500/10',
    border: 'border-emerald-500/20', borderFocus: 'focus:border-emerald-500/50', ringFocus: 'ring-emerald-500/10',
    gradientFrom: 'from-emerald-500', gradientTo: 'to-teal-600',
    iconColor: 'text-emerald-500', shadow: 'shadow-emerald-900/20'
  },
  rose: {
    name: 'rose',
    text: 'text-rose-500', textDark: 'text-rose-600', textLight: 'text-rose-400',
    bg: 'bg-rose-500', bgLight: 'bg-rose-500/10',
    border: 'border-rose-500/20', borderFocus: 'focus:border-rose-500/50', ringFocus: 'ring-rose-500/10',
    gradientFrom: 'from-rose-500', gradientTo: 'to-pink-600',
    iconColor: 'text-rose-500', shadow: 'shadow-rose-900/20'
  },
  violet: {
    name: 'violet',
    text: 'text-violet-500', textDark: 'text-violet-600', textLight: 'text-violet-400',
    bg: 'bg-violet-500', bgLight: 'bg-violet-500/10',
    border: 'border-violet-500/20', borderFocus: 'focus:border-violet-500/50', ringFocus: 'ring-violet-500/10',
    gradientFrom: 'from-violet-500', gradientTo: 'to-purple-600',
    iconColor: 'text-violet-500', shadow: 'shadow-violet-900/20'
  },
  cyan: {
    name: 'cyan',
    text: 'text-cyan-500', textDark: 'text-cyan-600', textLight: 'text-cyan-400',
    bg: 'bg-cyan-500', bgLight: 'bg-cyan-500/10',
    border: 'border-cyan-500/20', borderFocus: 'focus:border-cyan-500/50', ringFocus: 'ring-cyan-500/10',
    gradientFrom: 'from-cyan-500', gradientTo: 'to-blue-600',
    iconColor: 'text-cyan-500', shadow: 'shadow-cyan-900/20'
  }
};

const THEME_KEYS = Object.keys(THEMES) as ThemeColor[];

const rotatingMessages = [
  { title: "Empowering Solar Innovations.", iconName: "Zap" },
  { title: "Secure Energy Management.", iconName: "Lock" },
  { title: "Intelligent System Control.", iconName: "Settings2" },
  { title: "Insightful Energy Analytics.", iconName: "Eye" },
];
const iconsMap: { [key: string]: React.ElementType } = { Zap, Lock, Settings2, Eye };

const users: User[] = [
  { email: 'admin@av.lk', passwordHash: 'AVR&D490', role: UserRole.ADMIN, avatar: `https://avatar.vercel.sh/admin-av.png`, name: 'Admin SolarCtrl', redirectPath: '/control' },
  { email: 'operator@av.lk', passwordHash: 'operator123', role: UserRole.OPERATOR, avatar: `https://avatar.vercel.sh/operator-solar.png`, name: 'Operator Prime', redirectPath: '/maintenance' },
  { email: 'viewer@av.lk', passwordHash: 'viewer123', role: UserRole.VIEWER, avatar: `https://avatar.vercel.sh/viewer-energy.png`, name: 'Guest Observer', redirectPath: '/dashboard' },
];

const loginSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email address." }),
  password: z.string().min(1, { message: "Password cannot be empty." }),
});
type LoginFormValues = z.infer<typeof loginSchema>;

type IconType = ForwardRefExoticComponent<Omit<LucideProps, "ref"> & RefAttributes<SVGSVGElement>>;
interface FormItemConfigBase { name: "email" | "password"; label: string; placeholder: string; icon: IconType; type: string; }
interface EmailFormItemConfig extends FormItemConfigBase { name: "email"; type: "email"; }
interface PasswordFormItemConfig extends FormItemConfigBase { name: "password"; type: "text" | "password"; rightIcon: IconType; onRightIconClick: () => void; rightIconAriaLabel: string; }
type FormItemConfig = EmailFormItemConfig | PasswordFormItemConfig;

const RedirectingLoader = ({ userName, userRole, theme }: { userName: string, userRole: string, theme: ThemePalette }) => (
  <motion.div
    key="redirecting-loader"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-50/95 dark:bg-black/95 backdrop-blur-3xl text-slate-900 dark:text-white p-8 text-center"
  >
    <div className={`absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] ${theme.gradientFrom.replace('from-', 'from-')}/10 via-transparent to-transparent opacity-50`} />

    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1, transition: { type: 'spring', stiffness: 150, damping: 15, delay: 0.1 } }}
      className="relative"
    >
      <div className={`absolute inset-0 ${theme.bg}/20 blur-xl rounded-full`} />
      <CheckCircle className={`h-20 w-20 sm:h-24 sm:w-24 text-green-500 dark:text-green-400 mb-8 relative z-10`} strokeWidth={1.5} />
    </motion.div>

    <motion.h2
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1, transition: { delay: 0.2 } }}
      className="text-3xl sm:text-4xl font-bold mb-3 bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-500 dark:from-white dark:to-slate-400"
    >
      Welcome back, {userName}!
    </motion.h2>

    <motion.p
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1, transition: { delay: 0.3 } }}
      className="text-slate-500 dark:text-slate-400 mb-10 text-base sm:text-lg max-w-md mx-auto"
    >
      Authenticating as <span className={`${theme.textDark} dark:${theme.textLight} font-medium`}>{userRole}</span>. Loading your workspace...
    </motion.p>

    <div className="flex items-center space-x-4 text-slate-400 dark:text-slate-300">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
      >
        <CircleDotDashed className={`h-8 w-8 ${theme.text} opacity-80`} />
      </motion.div>
      <motion.div className="h-1 w-24 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden relative">
        <motion.div
          className={`absolute inset-y-0 left-0 ${theme.bg}`}
          initial={{ width: "0%" }}
          animate={{ width: "100%" }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
        />
      </motion.div>
    </div>
  </motion.div>
);

export default function LoginPage() {
  const router = useRouter();
  const setCurrentUserInStore = useAppStore((state) => state.setCurrentUser);
  const directStoreUser = useAppStore((state) => state.currentUser);

  // --- SYSTEM STATUS LOGIC ---
  // Hook for WebSocket (gives connect/isConnected/url)
  const { connect: connectWebSocket, isConnected: isWebSocketConnected, activeUrl: webSocketUrl } = useWebSocket();

  // Store State
  const mqttStatus = useAppStore((state) => state.mqttStatus);
  const nodeValues = useAppStore(state => state.opcUaNodeValues);
  const {
    aiDailyBriefing,
    fetchDailyBriefing,
    aiConfig
  } = useAppStore();

  const { config } = useConfig();

  // Fetch AI Briefing on Mount & Auto-Refresh
  useEffect(() => {
    if (aiConfig?.isAiEnabled) {
      fetchDailyBriefing();

      // Set up auto-refresh every 5 minutes
      const FIVE_MINUTES = 5 * 60 * 1000;
      const intervalId = setInterval(() => {
        if (aiConfig?.isAiEnabled) {
          fetchDailyBriefing();
        }
      }, FIVE_MINUTES);

      return () => clearInterval(intervalId);
    }
  }, [aiConfig?.isAiEnabled, fetchDailyBriefing]);

  // Derived AI Content
  const carouselSlides = useMemo(() => {
    if (aiDailyBriefing?.carousel_slides && aiDailyBriefing.carousel_slides.length > 0) {
      return aiDailyBriefing.carousel_slides;
    }
    return [
      {
        title: "Empowering Solar Innovations",
        content: "Leveraging advanced machine learning algorithms to orchestrate high-frequency energy flow adjustments 24/7, ensuring peak conversion efficiency and maximum power point tracking across every photovoltaic string."
      },
      {
        title: "Secure Energy Management",
        content: "Architected with robust off-grid islanding capabilities and industrial-grade encryption protocols to guarantee mission-critical power delivery and system stability under the most volatile environmental conditions."
      },
      {
        title: "Intelligent System Control",
        content: "Integrating high-speed remote terminal units for sub-second data acquisition and autonomous logic execution, providing the real-time monitoring necessary to keep your utility-scale plant running at peak performance."
      },
      {
        title: "Insightful Energy Analytics",
        content: "Utilizing deep learning neural networks to cross-reference historical load data with real-time meteorological forecasts, accurately predicting usage patterns to eliminate grid imbalance and significantly reduce waste."
      },
      {
        title: "Advanced Grid Synchronization",
        content: "Precision frequency and phase matching protocols that facilitate seamless integration with the utility network while adhering to strict international grid code compliance and power quality standards."
      }
    ];
  }, [aiDailyBriefing]);

  const greetingToDisplay = useMemo(() => {
    return aiDailyBriefing?.greeting || `Welcome to ${APP_NAME}`;
  }, [aiDailyBriefing]);

  const shortInsightToDisplay = useMemo(() => {
    return aiDailyBriefing?.shortInsight || "System is operating normally.";
  }, [aiDailyBriefing]);


  // Local Status State
  const [plcStatus, setPlcStatus] = useState<'online' | 'offline' | 'disconnected'>('disconnected');
  const [dbStatus, setDbStatus] = useState<"online" | "offline" | "disconnected">("disconnected");
  const [delay, setDelay] = useState<number>(0);
  const [lastUpdateTime, setLastUpdateTime] = useState<number>(Date.now());


  // Visibility State from Store
  const isPlcVisible = useAppStore(state => state.isPlcVisible);
  const isDbVisible = useAppStore(state => state.isDbVisible);
  const plantNameConfig = useAppStore(state => state.aiConfig?.plantName); // Or fetch from PlantConfig slice if available

  // ... (Polling logic remains same)
  const checkPlcConnection = useCallback(async () => {
    if (!isPlcVisible) {
      setPlcStatus('disconnected'); // Or keep 'disconnected' to show as off
      return;
    }
    try {
      const r = await fetch('/api/opcua/status');
      if (!r.ok) { setPlcStatus('disconnected'); return; }
      const d = await r.json();
      const nS = d.connectionStatus;
      if (nS && ['online', 'offline', 'disconnected'].includes(nS)) {
        setPlcStatus(nS);
      } else {
        setPlcStatus('disconnected');
      }
    } catch (e) {
      setPlcStatus('disconnected');
    }
  }, [isPlcVisible]);

  const checkDbStatus = useCallback(async () => {
    if (!isDbVisible) {
      setDbStatus("disconnected");
      return;
    }
    try {
      const response = await fetch("/api/db-status", {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) { setDbStatus("disconnected"); return; }
      const data = await response.json();
      if (data && typeof data.status === "string") {
        setDbStatus(data.status === "online" ? "online" : "offline");
      } else {
        setDbStatus("disconnected");
      }
    } catch (error) {
      setDbStatus("disconnected");
    }
  }, []);

  // Polling Effects
  useEffect(() => {
    checkPlcConnection();
    checkDbStatus();
    const plcI = setInterval(checkPlcConnection, 15000);
    const dbInterval = setInterval(checkDbStatus, 30000);
    return () => { clearInterval(plcI); clearInterval(dbInterval); };
  }, [checkPlcConnection, checkDbStatus, isPlcVisible, isDbVisible]);

  // Daley Tracking
  useEffect(() => {
    if (Object.keys(nodeValues).length > 0) {
      setLastUpdateTime(Date.now());
    }
  }, [nodeValues]);

  useEffect(() => {
    const lagI = setInterval(() => {
      const cD = Date.now() - lastUpdateTime;
      setDelay(cD);
    }, 1000);
    return () => clearInterval(lagI);
  }, [lastUpdateTime]);

  // Handle WS Reconnect Click
  const handleWsClick = useCallback(() => {
    if (!isWebSocketConnected) {
      connectWebSocket();
      toast.info("Attempting WebSocket Reconnection...");
    }
  }, [isWebSocketConnected, connectWebSocket]);


  // --- AUTH & PAGE STATE ---
  const [isStoreHydrated, setIsStoreHydrated] = useState(false);
  const [pageState, setPageState] = useState<'loading' | 'onboarding_required' | 'login_form' | 'admin_login_for_setup'>('loading');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [redirectingUser, setRedirectingUser] = useState<User | null>(null);

  const [currentImageIndex, setCurrentImageIndex] = useState(Math.floor(Math.random() * imageUrls.length));
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0); // Renamed from currentMessageIndex
  const [showAdminPasswordForSetup, setShowAdminPasswordForSetup] = useState(false);

  // Initialize with a default, but effect will randomize it
  const [currentTheme, setCurrentTheme] = useState<ThemePalette>(THEMES.amber);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' },
  });

  const adminSetupForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    // Randomize theme on mount
    const randomKey = THEME_KEYS[Math.floor(Math.random() * THEME_KEYS.length)];
    setCurrentTheme(THEMES[randomKey]);

    const checkHydration = () => {
      if (useAppStore.persist.hasHydrated()) {
        setIsStoreHydrated(true);
        return true;
      }
      return false;
    };

    if (checkHydration()) return;

    const unsubscribe = useAppStore.persist.onHydrate(() => {
      setIsStoreHydrated(true);
    });

    const timer = setTimeout(() => {
      if (!isStoreHydrated && useAppStore.persist.hasHydrated()) {
        setIsStoreHydrated(true);
      }
    }, 250);

    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [isStoreHydrated]);


  const performLogin = useCallback(async (values: LoginFormValues, isAdminSetupLogin: boolean = false) => {
    if (!isAdminSetupLogin && pageState !== 'login_form') {
      toast.error("System Not Ready", { description: "Initial setup may be required by an administrator." });
      return;
    }
    setIsSubmitting(true); setLoginError(null);



    const user = users.find((u) => u.email.toLowerCase() === values.email.toLowerCase() && u.passwordHash === values.password);

    if (user) {
      logActivity('LOGIN_SUCCESS', { email: user.email, role: user.role }, '/login', 'info');
      setCurrentUserInStore(user);

      setRedirectingUser(user);
      setIsRedirecting(true);

      if (isAdminSetupLogin) {
        if (user.role === UserRole.ADMIN) {
          router.push('/onboarding');
        } else {
          setIsRedirecting(false);
          setRedirectingUser(null);
          toast.error("Admin Privileges Required", { description: "Only an administrator can perform the initial setup." });
          adminSetupForm.setError("root.serverError", { message: "This account does not have admin rights." });
          setIsSubmitting(false);
          return;
        }
      } else {
        // Standard Login
        if (pageState === 'onboarding_required') {
          if (user.role === UserRole.ADMIN) {
            router.push('/onboarding');
          } else {
            setIsRedirecting(false);
            setRedirectingUser(null);
            toast.error("System Setup Required", { description: "The system is not configured. Please login with an Administrator account to proceed with setup." });
            setIsSubmitting(false);
          }
        } else {
          router.prefetch(user.redirectPath);
          setTimeout(() => router.push(user.redirectPath), 500);
        }
      }

    } else {
      const msg = 'Invalid credentials. Please review your email and password.';
      toast.error("Login Failed", { description: msg });
      logActivity('LOGIN_FAILURE', { error: msg, attemptedEmail: values.email }, '/login', 'warn');
      setLoginError(msg);
      if (isAdminSetupLogin) {
        adminSetupForm.setError("root.serverError", { message: msg });
      } else {
        form.setError("root.serverError", { message: msg });
      }
      setIsSubmitting(false);
    }
  }, [router, setCurrentUserInStore, pageState, form, adminSetupForm]);


  useEffect(() => {
    if (!isStoreHydrated) {
      setPageState('loading');
      return;
    }

    const checkOnboardingAndUser = async () => {
      setPageState('loading');



      let isSystemConfigured = false;
      let serverCheckFailed = false;

      // 1. Check Server Truth First
      try {
        const statusRes = await fetch('/api/system/status');
        if (statusRes.ok) {
          const statusData = await statusRes.json();
          if (statusData.configured === false) {
            isSystemConfigured = false;
          } else {
            isSystemConfigured = !!statusData.configured;
          }
        } else {
          serverCheckFailed = true;
        }
      } catch (e) {
        console.error("Server status check failed", e);
        serverCheckFailed = true;
      }

      // 2. Check Local as Fallback
      const completed = await isOnboardingComplete();

      // Trust server if it responded, else fallback
      const effectivelyConfigured = serverCheckFailed ? completed : isSystemConfigured;

      if (!effectivelyConfigured) {
        // 3. Try Sync (if missing local config but maybe server has it?)
        let synced = false;
        try {
          const checkRes = await fetch('/api/onboarding/check-config');
          if (checkRes.ok) {
            const { configExists } = await checkRes.json();
            if (configExists) {
              const configRes = await fetch('/api/onboarding/get-server-config');
              if (configRes.ok) {
                const serverConfig = await configRes.json();
                await saveOnboardingData(serverConfig);
                toast.success("System synced.");
                synced = true;
              }
            }
          }
        } catch (e) { /* ignore */ }

        if (synced) {
          proceedToLoginOrDashboard();
          return;
        }

        // 4. Definitely Not Configured
        // Use directStoreUser (from outer scope) to check if we should force redirect Admin
        if (directStoreUser && directStoreUser.role === UserRole.ADMIN && directStoreUser.email !== 'guest@example.com') {
          toast.info("Setup Required", { description: "Redirecting to setup wizard." });
          router.replace('/onboarding');
        } else {
          setPageState('onboarding_required');
        }

      } else {
        // 5. Configured
        proceedToLoginOrDashboard();
      }
    };

    const proceedToLoginOrDashboard = () => {
      if (directStoreUser && directStoreUser.email !== 'guest@example.com') {
        console.log("User authenticated, redirecting...", directStoreUser.email);
        setRedirectingUser(directStoreUser);
        setIsRedirecting(true);
        router.replace(directStoreUser.redirectPath);
      } else {
        setPageState('login_form');
      }
    };

    checkOnboardingAndUser();
  }, [router, isStoreHydrated, directStoreUser]);

  useEffect(() => {
    const imageI = setInterval(() => setCurrentImageIndex((p) => (p + 1) % imageUrls.length), 8000);
    const slideI = setInterval(() => setCurrentSlideIndex((p) => (p + 1) % carouselSlides.length), 8000); // 8s per slide
    return () => { clearInterval(imageI); clearInterval(slideI); };
  }, [carouselSlides]); // Add dependency

  // RENDER LOGIC

  if (isRedirecting && redirectingUser) {
    return <RedirectingLoader userName={redirectingUser.name} userRole={redirectingUser.role} theme={currentTheme} />;
  }

  if (pageState === 'loading' || !isStoreHydrated) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 flex flex-col items-center justify-center bg-slate-50 dark:bg-zinc-950 text-slate-800 dark:text-slate-200 z-50 transition-colors">
        <div className={`absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] ${currentTheme.gradientFrom}/10 via-transparent to-transparent`} />
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 100 } }} className="relative z-10 flex flex-col items-center">
          <AppLogo className={`h-16 w-auto ${currentTheme.text} mb-8`} />
          <div className={`flex items-center space-x-3 ${currentTheme.textDark} dark:${currentTheme.textLight} opacity-80`}>
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-sm font-medium tracking-widest uppercase">Initializing System</span>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  if (pageState === 'onboarding_required' || pageState === 'admin_login_for_setup') {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 dark:bg-zinc-950 relative overflow-hidden p-4 transition-colors">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-amber-600/10 via-slate-100/50 dark:via-zinc-900/50 to-transparent" />
        <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-amber-900/5 to-transparent" />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="w-full max-w-lg relative z-10"
        >
          <div className="backdrop-blur-xl bg-white/70 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-8 sm:p-12 text-center">
              <motion.div
                initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.2 }}
                className={`h-16 w-16 bg-gradient-to-br ${currentTheme.gradientFrom} ${currentTheme.gradientTo} rounded-2xl mx-auto flex items-center justify-center mb-6 shadow-lg ${currentTheme.shadow}`}
              >
                <Settings2 className="h-8 w-8 text-white" />
              </motion.div>
              <h1 className="text-3xl font-bold text-slate-800 dark:text-white mb-2">System Setup</h1>
              <p className="text-slate-500 dark:text-zinc-400 mb-8">This control panel requires initial configuration. Please log in as an administrator.</p>

              {pageState === 'admin_login_for_setup' ? (
                <Form {...adminSetupForm}>
                  <form onSubmit={adminSetupForm.handleSubmit(values => performLogin(values, true))} className="space-y-4 text-left">
                    {process.env.NODE_ENV === 'development' && (
                      <div className={`${currentTheme.bgLight} border ${currentTheme.border} rounded-lg p-3 mb-4`}>
                        <p className={`text-xs ${currentTheme.textDark} dark:${currentTheme.textLight} mb-2 font-medium uppercase tracking-wider`}>Dev Shortcuts</p>
                        <div className="flex flex-wrap gap-2">
                          {users.filter(u => u.role === UserRole.ADMIN).map(u => (
                            <button key={u.email} type="button" onClick={() => { adminSetupForm.setValue('email', u.email); adminSetupForm.setValue('password', u.passwordHash!); }}
                              className={`${currentTheme.bgLight} hover:${currentTheme.bg}/30 ${currentTheme.textDark} dark:${currentTheme.textLight} text-xs px-2 py-1 rounded transition-colors`}>
                              {u.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <FormField control={adminSetupForm.control} name="email" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-slate-600 dark:text-zinc-400">Admin Email</FormLabel>
                        <FormControl>
                          <Input {...field} className={`bg-white/60 dark:bg-black/40 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 ${currentTheme.borderFocus} ${currentTheme.ringFocus}`} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={adminSetupForm.control} name="password" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-slate-600 dark:text-zinc-400">Password</FormLabel>
                        <div className="relative">
                          <Input type={showAdminPasswordForSetup ? "text" : "password"} {...field} className={`bg-white/60 dark:bg-black/40 border-slate-300 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 ${currentTheme.borderFocus} ${currentTheme.ringFocus} pr-10`} />
                          <button type="button" onClick={() => setShowAdminPasswordForSetup(!showAdminPasswordForSetup)} className={`absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 hover:${currentTheme.text} dark:hover:text-white`}>
                            {showAdminPasswordForSetup ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <Button type="submit" disabled={isSubmitting} className={`w-full bg-gradient-to-r ${currentTheme.gradientFrom} ${currentTheme.gradientTo} text-white font-semibold h-12 shadow-lg ${currentTheme.shadow}`}>
                      {isSubmitting ? <Loader2 className="animate-spin" /> : "Authenticate & Configure"}
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setPageState('onboarding_required')} className="w-full text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300">Cancel</Button>
                  </form>
                </Form>
              ) : (
                <Button onClick={() => setPageState('admin_login_for_setup')} className="w-full bg-slate-900 dark:bg-white text-white dark:text-black hover:bg-slate-800 dark:hover:bg-zinc-200 font-bold h-12 rounded-xl">
                  Admin Login
                </Button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // MAIN LOGIN UI
  return (
    <div className={`flex min-h-screen w-full bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-white overflow-hidden font-sans selection:${currentTheme.bg}/30 transition-colors duration-500`}>

      {/* LEFT COLUMN: Visuals */}
      <div className="hidden lg:flex w-[65%] relative flex-col justify-between p-12 overflow-hidden bg-slate-900 dark:bg-zinc-950">
        {/* Background Image Carousel */}
        <AnimatePresence mode="popLayout">
          <motion.div
            key={currentImageIndex}
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2, ease: "easeInOut" }}
            className="absolute inset-0 z-0"
          >
            <Image
              src={imageUrls[currentImageIndex]}
              alt="Background"
              fill
              className="object-cover opacity-60 mix-blend-overlay saturate-50"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-100 via-slate-100/40 to-transparent dark:from-zinc-950 dark:via-zinc-950/40" />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-100/80 to-transparent dark:from-zinc-950/80" />
          </motion.div>
        </AnimatePresence>

        {/* Content Overlay */}
        <div className="relative z-10 pt-8">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 }}>
            <AppLogo className={`h-12 w-auto ${currentTheme.text} mb-6`} />
          </motion.div>
        </div>

        <div className="relative z-10 w-full">
          <div className="h-full mb-4 flex flex-col justify-end">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlideIndex}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.8 }}
                className="space-y-4"
              >
                <h2 className={`text-[clamp(3rem,5vw,6rem)] font-extrabold tracking-tight leading-[0.9] mb-6 ${currentTheme.textDark} dark:${currentTheme.textLight} w-full`}>
                  {carouselSlides[currentSlideIndex]?.title}
                </h2>
                <p className="text-[clamp(1rem,1.5vw,1.5rem)]  text-slate-500 dark:text-zinc-400 w-full leading-relaxed">
                  {carouselSlides[currentSlideIndex]?.content}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex space-x-3 mt-8">
            {carouselSlides.map((_, idx) => (
              <div
                key={idx}
                className={`flex transition-all duration-700 ease-out ${idx === currentSlideIndex ? "w-24" : "w-6"}`}
              >
                <div className={`h-2 rounded-full w-full ${idx === currentSlideIndex ? currentTheme.bg : "bg-slate-300 dark:bg-zinc-600/50"}`} />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 min-h-[100px]" />

        <div className="relative z-10 flex flex-col gap-4 w-full pr-4">
          <div className="flex flex-nowrap items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <div className="scale-90 origin-left">
                <ConnectivityBar
                  plcStatus={plcStatus}
                  dbStatus={dbStatus}
                  mqttStatus={mqttStatus || 'Disconnected'}
                  aiStatus={aiConfig?.isAiEnabled ? 'online' : 'offline'}
                  wsConnected={isWebSocketConnected}
                  wsDelay={delay}
                  wsAddress={webSocketUrl}
                  onWsClick={handleWsClick}
                />
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-xs text-slate-700 dark:text-zinc-300 font-mono opacity-60">
                {VERSION}
              </div>
            </div>
          </div>

          {/* AI Disclaimer Relocated Here */}
          <div className="text-[10px] text-slate-500/80 dark:text-slate-400/50 max-w-md">
            <span className="font-semibold text-violet-500">AV-Bot Caution:</span> AI insights may vary. Always verify critical operational data with physical readings.
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Login Form */}
      <div className="w-full lg:w-[45%] flex flex-col justify-center items-center relative p-6 sm:p-12 lg:p-24 bg-slate-50 dark:bg-zinc-950 transition-colors duration-500">
        <ThemeToggleButton />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-100/40 via-white to-white dark:from-indigo-900/20 dark:via-zinc-950 dark:to-zinc-950 lg:hidden" />
        <div className={`absolute top-0 right-0 w-full h-[500px] bg-gradient-to-b ${currentTheme.gradientFrom.replace('from-', 'from-')}/5 to-transparent pointer-events-none`} />

        {/* Mobile Bg Image (faint) */}
        <div className="absolute inset-0 lg:hidden z-0 opacity-10 dark:opacity-20">
          <Image src={imageUrls[0]} alt="bg" fill className="object-cover" />
          <div className="absolute inset-0 bg-white/90 dark:bg-zinc-950/90" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="w-full max-w-md relative z-10"
        >
          <div className="mb-10 lg:hidden flex justify-center">
            <AppLogo className={`h-14 w-auto ${currentTheme.text} mb-4`} />
          </div>

          <div className="mb-8">
            {/* Welcome Header */}
            <div className="mb-6">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2 bg-clip-text text-transparent bg-gradient-to-r from-slate-900 via-slate-700 to-slate-900 dark:from-white dark:via-slate-200 dark:to-white">
                {greetingToDisplay}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Welcome back. Please sign in to access your dashboard.
              </p>
            </div>

            {/* AV-Bot Header Replacement */}
            <div className="flex flex-col gap-4 mb-6">
              <AiStatusBanner
                customMessage={shortInsightToDisplay}
                onExpand={() => setIsAiChatOpen(true)}
                className="w-full"
              />

              {/* Plant Name Subtitle */}
              {(config?.plant?.name || plantNameConfig) && (
                <div className="px-1 text-center">
                  <h2 className="text-xl font-semibold text-slate-700 dark:text-zinc-300">
                    {config?.plant?.name || plantNameConfig}
                  </h2>
                </div>
              )}

            </div>
          </div>

          <LoginFormInternalContent
            form={form}
            onSubmit={values => performLogin(values, false)}
            isSubmitting={isSubmitting}
            loginError={loginError}
            theme={currentTheme}
            onGoogleLogin={() => toast.info("Google integration coming soon.")}
          />

          <div className="mt-12 pt-8 border-t border-slate-200 dark:border-zinc-900 text-center">
            <p className="text-xs text-slate-500 dark:text-zinc-600">
              © {new Date().getFullYear()} {APP_AUTHOR}. <br className="sm:hidden" /> Secure SCADA Infrastructure.
            </p>
            <p className="text-[10px] text-slate-400 dark:text-zinc-700 mt-2 font-mono lg:hidden">
              {VERSION}
            </p>
          </div>
        </motion.div>
      </div>

      <Dialog open={isAiChatOpen} onOpenChange={setIsAiChatOpen}>
        <DialogContent className="sm:max-w-[500px] p-0 border-none bg-transparent shadow-none overflow-hidden">
          <AIChatCard className="w-full h-full shadow-2xl" />
        </DialogContent>
      </Dialog>
    </div >
  );
}

const LoginFormInternalContent = React.memo(({
  form: rhForm, onSubmit, isSubmitting, loginError, onGoogleLogin, theme
}: {
  form: UseFormReturn<LoginFormValues>;
  onSubmit: (values: LoginFormValues) => void;
  isSubmitting: boolean;
  loginError: string | null;
  onGoogleLogin: () => void;
  theme: ThemePalette;
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const togglePasswordVisibility = () => setShowPassword(!showPassword);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      {/* Dev Shortcuts Panel */}
      {process.env.NODE_ENV === 'development' && (
        <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 mb-6 backdrop-blur-sm">
          <div className="flex items-center text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-3 uppercase tracking-wider">
            <Sparkles className={`h-3 w-3 mr-2 ${theme.text}`} /> Rapid Access
          </div>
          <div className="grid grid-cols-1 gap-2">
            {users.map(u => (
              <button key={u.email} onClick={() => { rhForm.setValue('email', u.email); rhForm.setValue('password', u.passwordHash!); }}
                className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800 transition-colors group text-left"
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-1.5 h-1.5 rounded-full ${u.role === UserRole.ADMIN ? theme.bg : 'bg-slate-500'}`} />
                  <span className="text-sm font-medium text-slate-700 dark:text-zinc-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">{u.name}</span>
                </div>
                <span className="text-[10px] bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-1.5 py-0.5 rounded text-slate-500 dark:text-zinc-500">{u.role}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <Form {...rhForm}>
        <form onSubmit={rhForm.handleSubmit(onSubmit)} className="space-y-5">

          {/* Email Field */}
          <FormField control={rhForm.control} name="email" render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider ml-1">Email Address</FormLabel>
              <FormControl>
                <div className={`relative group transition-all duration-300 rounded-xl bg-white dark:bg-zinc-900/60 border ${focusedField === 'email' ? `${theme.borderFocus} ring-2 ${theme.ringFocus}` : 'border-slate-200 dark:border-zinc-800'}`}>
                  <div className={`absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 group-focus-within:${theme.textDark} dark:group-focus-within:${theme.textLight} transition-colors`}>
                    <Mail size={18} />
                  </div>
                  <Input
                    {...field}
                    placeholder="name@company.com"
                    className="bg-transparent border-none text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 h-12 pl-12 focus-visible:ring-0 text-[15px]"
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />

          {/* Password Field */}
          <FormField control={rhForm.control} name="password" render={({ field }) => (
            <FormItem>
              <div className="flex justify-between items-center ml-1">
                <FormLabel className="text-xs font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Password</FormLabel>
                <a href="#" tabIndex={-1} onClick={(e) => { e.preventDefault(); toast.info("Contact admin to reset credentials.") }} className={`text-xs ${theme.textDark}/80 dark:${theme.textLight}/80 hover:${theme.textDark} dark:hover:${theme.textLight} hover:underline`}>Forgot?</a>
              </div>
              <FormControl>
                <div className={`relative group transition-all duration-300 rounded-xl bg-white dark:bg-zinc-900/60 border ${focusedField === 'password' ? `${theme.borderFocus} ring-2 ${theme.ringFocus}` : 'border-slate-200 dark:border-zinc-800'}`}>
                  <div className={`absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 group-focus-within:${theme.textDark} dark:group-focus-within:${theme.textLight} transition-colors`}>
                    <Lock size={18} />
                  </div>
                  <Input
                    type={showPassword ? "text" : "password"}
                    {...field}
                    placeholder="••••••••••••"
                    className="bg-transparent border-none text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 h-12 pl-12 pr-12 focus-visible:ring-0 text-[15px]"
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                  />
                  <button
                    type="button"
                    onClick={togglePasswordVisibility}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />

          <AnimatePresence>
            {loginError && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                className="flex items-center gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-200 text-sm">
                <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
                <span>{loginError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <Button type="submit" disabled={isSubmitting}
            className={`w-full h-12 bg-gradient-to-r ${theme.gradientFrom} ${theme.gradientTo} text-white font-bold rounded-xl shadow-lg ${theme.shadow} active:scale-[0.98] transition-all duration-200 relative overflow-hidden group`}>
            <span className="relative z-10 flex items-center justify-center gap-2">
              {isSubmitting ? <Loader2 className="animate-spin h-5 w-5" /> : <>Sign In <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" /></>}
            </span>
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out skew-y-12" />
          </Button>

        </form>
      </Form>

      <div className="relative py-4">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200 dark:border-zinc-900"></div></div>
        <div className="relative flex justify-center text-xs uppercase"><span className="bg-slate-50 dark:bg-zinc-950 px-2 text-slate-400 dark:text-zinc-500">Or continue with</span></div>
      </div>

      <button onClick={onGoogleLogin} className="w-full flex items-center justify-center gap-3 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-medium h-12 rounded-xl transition-all border border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 active:scale-[0.99]">
        <svg className="h-5 w-5" viewBox="0 0 24 24"><path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" /><path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" /><path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" /><path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" /></svg>
        Google
      </button>
    </div>
  );
});
LoginFormInternalContent.displayName = 'LoginFormInternalContent';

const ThemeToggleButton = React.memo(() => {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) { return null; }

  const cycleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

  return (
    <motion.button
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={cycleTheme}
      className="absolute top-6 right-6 z-50 p-3 rounded-full bg-slate-200/50 dark:bg-zinc-900/50 backdrop-blur border border-slate-300 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-300/50 dark:hover:bg-zinc-800 transition-all shadow-sm"
    >
      {theme === 'dark' ? <Moon size={20} /> : <Sun size={20} />}
    </motion.button>
  );
});
ThemeToggleButton.displayName = "ThemeToggleButton";