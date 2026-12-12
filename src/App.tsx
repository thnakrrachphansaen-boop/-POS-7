import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  Banknote,
  Calculator,
  FilePlus2,
  Keyboard,
  LayoutGrid,
  Link2,
  PlaySquare,
  Printer,
  QrCode,
  ReceiptText,
  Settings,
  Split,
  User,
} from 'lucide-react';
import {BlankLabelStudio} from './components/BlankLabelStudio';
import {HistoryView} from './components/HistoryView';
import {OrderLabelModal} from './components/OrderLabelModal';
import {PaymentModal, type PaymentModalTab} from './components/PaymentModal';
import {PosTerminal} from './components/PosTerminal';
import {SettingsView} from './components/SettingsView';
import {SideMenuDrawer} from './components/SideMenuDrawer';
import {VideoStudioView} from './components/VideoStudioView';
import {VideoUrlPlayer} from './components/VideoUrlPlayer';
import type {
  FloatingQrButtonAction,
  MediaSettings,
  MotionPresetId,
  PaymentMethod,
  StoreSettings,
  TabId,
  Transaction,
  VideoSourceType,
} from './types/pos';
import {formatThaiDateTime, generateReceiptNo} from './utils/format';
import {
  clearUploadedVideo,
  getUploadedVideo,
  saveUploadedVideo,
} from './utils/mediaDb';
import {inferVideoMimeType} from './utils/videoSource';

const SETTINGS_STORAGE_KEY = 'grab_driver_pos_settings_v4';
const SCOOPY_PREFILL_FLAG_KEY = 'grab_driver_pos_scoopy_prefill_v1';
const MEDIA_STORAGE_KEY = 'grab_driver_pos_media_v3';
const MEDIA_MULTIPRESET_MIGRATION_KEY = 'grab_driver_pos_multipreset_init_v1';
const HISTORY_STORAGE_KEY = 'smart_pos_history_v1';

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'ยินดีต้อนรับ',
  welcomeTitle: 'ยินดีต้อนรับ',
  welcomeSubtitle: 'ขอบคุณที่ใช้บริการ',
  headerLogoDataUrl: '',
  driverName: 'ธนากร ราชพันแสน',
  driverSubInfo: 'Scoopy-i',
  footerText: 'ขอบคุณที่ใช้บริการ',
  promptPayId: '0812345678',
  promptPayAccountName: 'บัญชีรับเงินพร้อมเพย์',
  soundEnabled: true,
  floatingQrButtonEnabled: true,
  floatingQrButtonAction: 'promptpay',
};

const DEFAULT_MEDIA: MediaSettings = {
  sourceType: 'preset',
  presetId: 'convenience-promo',
  selectedPresets: ['convenience-promo', 'promptpay-guide', 'express-ride', 'grab-sticker-sheet'],
  presetMultiPlay: true,
  presetIntervalSec: 6,
  transitionEffect: 'random',
  customPresetImageDataUrl: '',
  customPresetAccentLine: '',
  customPresetHeadline: '',
  customPresetSubline: '',
  videoUrl: '',
  uploadedVideoName: '',
  autoplay: true,
  loop: true,
  muted: true,
  rotationEnabled: false,
  rotationIntervalSec: 10,
  rotationSources: ['preset'],
  marqueeEnabled: true,
  marqueeText:
    'สะดวก ง่าย จ่ายได้ทุกช่องทาง · รองรับเงินสด QR พร้อมเพย์ และแบ่งจ่ายผสม เงินสด + พร้อมเพย์ · ขอบคุณที่ใช้บริการ',
  marqueeSpeed: 'medium',
  marqueeStyle: 'scroll',
  marqueeBlink: false,
  marqueePosition: 'bottom',
  marqueeTheme: 'green',
  marqueeSize: 'md',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return {...fallback, ...JSON.parse(raw)};
  } catch {
    return fallback;
  }
}

function loadHistoryFromStorage(): Transaction[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialMedia(): MediaSettings {
  const loaded = loadFromStorage(MEDIA_STORAGE_KEY, DEFAULT_MEDIA);
  try {
    const migrated = localStorage.getItem(MEDIA_MULTIPRESET_MIGRATION_KEY);
    if (!migrated) {
      localStorage.setItem(MEDIA_MULTIPRESET_MIGRATION_KEY, '1');
      const currentSelected: MotionPresetId[] = Array.isArray(loaded.selectedPresets)
        ? loaded.selectedPresets
        : [];
      const defaultRotationPresets: MotionPresetId[] = [
        'convenience-promo',
        'promptpay-guide',
        'express-ride',
        'grab-sticker-sheet',
      ];
      const mergedSelected: MotionPresetId[] =
        currentSelected.length > 1
          ? currentSelected
          : Array.from(new Set<MotionPresetId>([loaded.presetId, ...defaultRotationPresets]));
      return {
        ...loaded,
        presetMultiPlay: true,
        selectedPresets: mergedSelected,
        presetIntervalSec: loaded.presetIntervalSec || 6,
        transitionEffect: loaded.transitionEffect || 'random',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return loaded;
}

function loadInitialSettings(): StoreSettings {
  const loaded = loadFromStorage(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS);
  try {
    const prefilled = localStorage.getItem(SCOOPY_PREFILL_FLAG_KEY);
    if (!prefilled) {
      localStorage.setItem(SCOOPY_PREFILL_FLAG_KEY, '1');
      if (!loaded.driverSubInfo?.trim()) {
        return {...loaded, driverSubInfo: 'Scoopy-i'};
      }
    }
  } catch {
    // Ignore storage errors
  }
  return loaded;
}

const TAB_TITLES: Record<TabId, string> = {
  home: 'หน้าแรก',
  player: 'เครื่องเล่นวิดีโอ URL',
  history: 'รายได้และประวัติบิล',
  settings: 'ตั้งค่าทั้งหมด',
  'qr-settings': 'ตั้งค่าระบบQR',
  video: 'วิดีโอและภาพเคลื่อนไหว',
  'label-studio': 'สร้างกระดาษเปล่า',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());

  const [settings, setSettings] = useState<StoreSettings>(() => loadInitialSettings());
  const [media, setMedia] = useState<MediaSettings>(() => loadInitialMedia());
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    loadHistoryFromStorage(),
  );

  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);
  const [checkoutState, setCheckoutState] = useState<{
    isOpen: boolean;
    amount: number;
    method: PaymentModalTab;
  }>({
    isOpen: false,
    amount: 0,
    method: 'promptpay',
  });
  const [resetSignal, setResetSignal] = useState<number>(0);
  const [pendingAmount, setPendingAmount] = useState<number>(0);
  const [keypadFocusSignal, setKeypadFocusSignal] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isOrderLabelOpen, setIsOrderLabelOpen] = useState<boolean>(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(MEDIA_STORAGE_KEY, JSON.stringify(media));
    } catch {
      // Ignore quota errors
    }
  }, [media]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(transactions));
    } catch {
      // Ignore quota errors
    }
  }, [transactions]);

  useEffect(() => {
    let cancelled = false;
    getUploadedVideo().then((blob) => {
      if (cancelled || !blob) return;
      const nextUrl = URL.createObjectURL(blob);
      setUploadedVideoUrl((prev) => prev ?? nextUrl);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const currentUrl = uploadedVideoUrl;
    return () => {
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [uploadedVideoUrl]);

  const handleUploadVideo = async (file: File) => {
    const playBlob = file.type
      ? file
      : new Blob([file], {type: inferVideoMimeType(file.name)});
    const nextUrl = URL.createObjectURL(playBlob);
    setUploadedVideoUrl(nextUrl);
    setMedia((prev) => {
      const prevSources: VideoSourceType[] =
        Array.isArray(prev.rotationSources) && prev.rotationSources.length > 0
          ? prev.rotationSources
          : ['preset', 'uploaded', 'url'];
      const nextSources: VideoSourceType[] = prevSources.includes('uploaded')
        ? prevSources
        : [...prevSources, 'uploaded'];
      return {
        ...prev,
        sourceType: 'uploaded',
        uploadedVideoName: file.name,
        rotationSources: nextSources,
      };
    });
    await saveUploadedVideo(file);
  };

  const handleRemoveUploadedVideo = async () => {
    await clearUploadedVideo();
    setUploadedVideoUrl(null);
    setMedia((prev) => ({
      ...prev,
      sourceType: 'preset',
      uploadedVideoName: '',
    }));
  };

  const handleOpenCheckout = (amount: number, initialMethod: PaymentModalTab) => {
    setCheckoutState({
      isOpen: true,
      amount: Math.max(0, amount),
      method: initialMethod,
    });
  };

  const handleCompletePayment = (payload: {
    method: PaymentMethod;
    totalAmount?: number;
    cashReceived: number;
    changeAmount: number;
    qrAmount: number;
    cashPart: number;
    note?: string;
  }): Transaction => {
    const {totalAmount: overrideTotal, ...rest} = payload;
    const newTx: Transaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      receiptNo: generateReceiptNo(transactions.length),
      createdAt: new Date().toISOString(),
      totalAmount: overrideTotal ?? checkoutState.amount,
      ...rest,
    };
    setTransactions((prev) => [newTx, ...prev]);
    setResetSignal((s) => s + 1);
    return newTx;
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen API restrictions in embedded iframes
    }
  };

  const floatingAction: FloatingQrButtonAction = settings.floatingQrButtonAction ?? 'promptpay';
  const isFloatingQrEnabled = settings.floatingQrButtonEnabled !== false;

  const FLOATING_ACTION_META: Record<
    FloatingQrButtonAction,
    {ariaLabel: string; icon: React.ComponentType<{className?: string}>}
  > = {
    promptpay: {ariaLabel: 'เปิด QR พร้อมเพย์ เพื่อรับชำระเงิน', icon: QrCode},
    cash: {ariaLabel: 'รับเงินสด', icon: Banknote},
    split: {ariaLabel: 'รับเงินแบบแบ่งจ่าย เงินสด + QR', icon: Split},
    calculator: {ariaLabel: 'เปิดเครื่องคิดเลขคำนวณยอด', icon: Calculator},
    keypad: {ariaLabel: 'เปิดแป้นตัวเลขคิดเงิน', icon: Keyboard},
    'order-label': {ariaLabel: 'พิมพ์ป้ายออเดอร์', icon: Printer},
    'blank-label': {ariaLabel: 'สร้างกระดาษเปล่า', icon: FilePlus2},
    history: {ariaLabel: 'ดูประวัติบิลวันนี้', icon: ReceiptText},
    video: {ariaLabel: 'ตั้งค่าวิดีโอและข้อความวิ่ง', icon: PlaySquare},
    player: {ariaLabel: 'เปิดเครื่องเล่นวิดีโอ URL', icon: Link2},
    settings: {ariaLabel: 'ตั้งค่าระบบและพร้อมเพย์', icon: Settings},
    menu: {ariaLabel: 'เปิดเมนูทั้งหมด', icon: LayoutGrid},
  };

  const floatingMeta = FLOATING_ACTION_META[floatingAction] ?? FLOATING_ACTION_META.promptpay;
  const FloatingIcon = floatingMeta.icon;

  const handleFloatingQrAction = () => {
    switch (floatingAction) {
      case 'keypad':
        setActiveTab('home');
        setKeypadFocusSignal((s) => s + 1);
        break;
      case 'order-label':
        setIsOrderLabelOpen(true);
        break;
      case 'blank-label':
        setActiveTab('label-studio');
        break;
      case 'history':
        setActiveTab('history');
        break;
      case 'video':
        setActiveTab('video');
        break;
      case 'player':
        setActiveTab('player');
        break;
      case 'settings':
        setActiveTab('settings');
        break;
      case 'menu':
        setIsDrawerOpen(true);
        break;
      default:
        handleOpenCheckout(pendingAmount, floatingAction);
        break;
    }
  };

  const isHomeTab = activeTab === 'home';

  return (
    <div
      className={`flex flex-col bg-[#F3F5F7] text-[#1A1D1F] ${
        isHomeTab ? 'h-dvh overflow-hidden' : 'min-h-dvh'
      }`}
    >
      {activeTab === 'label-studio' ? (
        <BlankLabelStudio
          settings={settings}
          onBackHome={() => setActiveTab('home')}
        />
      ) : (
        <>
          {/* Grab Driver Top Bar with Direct Desktop Nav + 1-Tap Menu Hub */}
          <header className="sticky top-0 z-45 shrink-0 bg-white border-b border-slate-200/90 shadow-2xs pt-safe w-full overflow-hidden">
            <div className="max-w-7xl mx-auto px-3 sm:px-5 py-1.5 sm:py-2 flex items-center justify-between gap-2 sm:gap-4">
              {/* Left Side: Logo in Defined Frame + Driver & Vehicle Info */}
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 max-w-[52%] md:max-w-xs shrink-0">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl border border-slate-200/90 bg-slate-50 shadow-xs flex items-center justify-center overflow-hidden shrink-0">
                  {settings.headerLogoDataUrl ? (
                    <img
                      src={settings.headerLogoDataUrl}
                      alt="โลโก้ร้าน"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 text-[#00B14F]">
                      <User className="w-5 h-5" />
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-start justify-center min-w-0">
                  {settings.driverName.trim() && (
                    <p className="font-display font-extrabold text-[clamp(13px,3.4vw,17px)] sm:text-base text-[#1A1D1F] leading-snug truncate max-w-full">
                      {settings.driverName.trim()}
                    </p>
                  )}
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-xs leading-none mt-0.5 truncate max-w-full">
                    {settings.driverSubInfo?.trim() && (
                      <span className="font-display font-bold text-[#00883D] truncate">
                        {settings.driverSubInfo.trim()}
                      </span>
                    )}
                    {settings.driverSubInfo?.trim() && (
                      <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <time
                      dateTime={now.toISOString()}
                      className="font-mono-tabular font-medium text-slate-500 whitespace-nowrap tabular-nums hidden sm:inline"
                    >
                      {formatThaiDateTime(now)}
                    </time>
                  </div>
                </div>
              </div>

              {/* Center (Desktop): Clean Single-Line Navigation Links */}
              <nav
                aria-label="เมนูลัดบนคอมพิวเตอร์"
                className="hidden md:flex items-center gap-5 text-sm font-display font-semibold text-slate-600"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#00883D] ${
                    activeTab === 'home' ? 'text-[#00883D] font-bold underline underline-offset-4' : ''
                  }`}
                >
                  หน้าแรก
                </button>
                <button
                  type="button"
                  onClick={() => setIsOrderLabelOpen(true)}
                  className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#00883D]"
                >
                  พิมพ์ป้าย
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('video')}
                  className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#00883D] ${
                    activeTab === 'video' || activeTab === 'player'
                      ? 'text-[#00883D] font-bold underline underline-offset-4'
                      : ''
                  }`}
                >
                  วิดีโอ
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#00883D] ${
                    activeTab === 'history' ? 'text-[#00883D] font-bold underline underline-offset-4' : ''
                  }`}
                >
                  ประวัติ
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#00883D] ${
                    activeTab === 'settings' ? 'text-[#00883D] font-bold underline underline-offset-4' : ''
                  }`}
                >
                  ตั้งค่า
                </button>
              </nav>

              {/* Right Side: Welcome Title (Mobile/Wide) + Unified 1-Tap Menu Button */}
              <div className="flex items-center justify-end gap-2 sm:gap-3 min-w-0 shrink-0">
                {settings.welcomeTitle.trim() && (
                  <div className="flex flex-col items-end justify-center text-right min-w-0 md:hidden lg:flex">
                    <h1 className="font-display font-black text-[clamp(13px,3.6vw,20px)] lg:text-xl text-[#00883D] leading-tight tracking-tight truncate max-w-[135px] sm:max-w-[200px]">
                      {settings.welcomeTitle.trim()}
                    </h1>
                    {settings.welcomeSubtitle.trim() && (
                      <p className="font-display font-medium text-[10px] sm:text-xs text-slate-500 leading-none truncate max-w-[135px] sm:max-w-[200px]">
                        {settings.welcomeSubtitle.trim()}
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(true)}
                  aria-label="เปิดเมนูทั้งหมดและตั้งค่า"
                  className="h-10 sm:h-11 px-2.5 sm:px-4 rounded-xl bg-[#00B14F] hover:bg-[#009944] text-white flex items-center gap-1.5 shadow-xs shrink-0 cursor-pointer transition-colors active:scale-[0.98]"
                >
                  <LayoutGrid className="w-4 h-4 shrink-0" />
                  <span className="font-display font-bold text-xs sm:text-sm whitespace-nowrap">
                    <span className="sm:hidden">เมนู</span>
                    <span className="hidden sm:inline">เมนูทั้งหมด</span>
                  </span>
                </button>
              </div>
            </div>
          </header>

          {/* Main Content Workspace */}
          <main
            className={`flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 ${
              isHomeTab
                ? `min-h-0 py-2 sm:py-3 flex flex-col overflow-hidden ${
                    isFloatingQrEnabled ? 'pb-[72px] md:pb-3' : 'pb-2 sm:pb-3'
                  }`
                : `py-3 sm:py-5 ${isFloatingQrEnabled ? 'pb-22 md:pb-5' : 'pb-safe md:pb-5'}`
            }`}
          >
            {activeTab !== 'home' && (
          <div className="mb-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="h-10 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs sm:text-sm font-display font-semibold text-[#1A1D1F] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 text-[#00B14F]" />
              <span>กลับหน้าคิดเงิน</span>
            </button>
            <h2 className="font-display font-bold text-sm sm:text-base text-slate-700 truncate">
              {TAB_TITLES[activeTab]}
            </h2>
          </div>
        )}

        {activeTab === 'home' && (
          <PosTerminal
            media={media}
            uploadedVideoUrl={uploadedVideoUrl}
            soundEnabled={settings.soundEnabled}
            recentTransactions={transactions}
            resetSignal={resetSignal}
            keypadFocusSignal={keypadFocusSignal}
            onAmountChange={setPendingAmount}
            onCheckout={handleOpenCheckout}
            onOpenOrderLabel={() => setIsOrderLabelOpen(true)}
            onOpenBlankLabel={() => setActiveTab('label-studio')}
            onOpenVideoStudio={() => setActiveTab('video')}
            onOpenUrlPlayer={() => setActiveTab('player')}
            onOpenHistory={() => setActiveTab('history')}
            onOpenSettings={() => setActiveTab('settings')}
            onOpenQrSettings={() => setActiveTab('qr-settings')}
            onOpenMenu={() => setIsDrawerOpen(true)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            transactions={transactions}
            onClearAll={() => setTransactions([])}
            onDeleteOne={(id) =>
              setTransactions((prev) => prev.filter((item) => item.id !== id))
            }
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdate={setSettings}
            onResetDefaults={() => setSettings(DEFAULT_SETTINGS)}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
          />
        )}

        {activeTab === 'qr-settings' && (
          <SettingsView
            settings={settings}
            onUpdate={setSettings}
            onResetDefaults={() => setSettings(DEFAULT_SETTINGS)}
            qrOnly
          />
        )}

        {activeTab === 'video' && (
          <VideoStudioView
            media={media}
            uploadedVideoUrl={uploadedVideoUrl}
            onUpdateMedia={setMedia}
            onUploadVideo={handleUploadVideo}
            onRemoveUploadedVideo={handleRemoveUploadedVideo}
            onOpenUrlPlayer={() => setActiveTab('player')}
          />
        )}

        {activeTab === 'player' && (
          <VideoUrlPlayer
            initialUrl={media.videoUrl}
            onPlayUrl={(validUrl) =>
              setMedia((prev) => ({
                ...prev,
                videoUrl: validUrl,
              }))
            }
          />
        )}

          </main>

          {/* Clean Footer (Desktop & Tablet) */}
          <footer className="hidden md:block shrink-0 mt-auto bg-white border-t border-slate-200/80">
            <div className="max-w-7xl mx-auto px-6 h-10 flex items-center justify-between text-xs text-slate-500">
              <span className="font-display font-semibold text-[#00883D]">{settings.footerText}</span>
              <span>รองรับเงินสด · QR พร้อมเพย์ · และจ่ายผสม</span>
            </div>
          </footer>

          {/* Standalone Floating Action QR Button (Configurable On/Off + Menu Action) */}
          {isFloatingQrEnabled && (
            <div className="fixed bottom-3 left-1/2 -translate-x-1/2 md:left-auto md:right-6 md:translate-x-0 md:bottom-12 z-40 pb-safe pointer-events-none">
              <button
                type="button"
                aria-label={floatingMeta.ariaLabel}
                title={floatingMeta.ariaLabel}
                onClick={handleFloatingQrAction}
                className="pointer-events-auto w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#00B14F] hover:bg-[#009944] active:scale-95 text-white border-4 border-white shadow-lg flex items-center justify-center cursor-pointer transition-all"
              >
                <FloatingIcon className="w-6 h-6 stroke-[2.2]" />
              </button>
            </div>
          )}
        </>
      )}

      <SideMenuDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenPaymentTab={(method) => handleOpenCheckout(pendingAmount, method)}
        onOpenOrderLabel={() => setIsOrderLabelOpen(true)}
        settings={settings}
        onUpdateSettings={setSettings}
        media={media}
        onUpdateMedia={setMedia}
        transactionCount={transactions.length}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />

      <PaymentModal
        isOpen={checkoutState.isOpen}
        totalAmount={checkoutState.amount}
        initialMethod={checkoutState.method}
        settings={settings}
        media={media}
        now={now}
        onClose={() => setCheckoutState((prev) => ({...prev, isOpen: false}))}
        onComplete={handleCompletePayment}
      />

      <OrderLabelModal
        isOpen={isOrderLabelOpen}
        onClose={() => setIsOrderLabelOpen(false)}
        onOpenBlankLabel={() => {
          setIsOrderLabelOpen(false);
          setActiveTab('label-studio');
        }}
      />
    </div>
  );
}
