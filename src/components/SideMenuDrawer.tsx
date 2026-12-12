import React, {useEffect} from 'react';
import {
  Banknote,
  Calculator,
  FilePlus2,
  FileText,
  Film,
  Home,
  Link2,
  Maximize2,
  Minimize2,
  PlaySquare,
  Printer,
  QrCode,
  Settings,
  Split,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {MediaSettings, StoreSettings, TabId} from '../types/pos';
import type {PaymentModalTab} from './PaymentModal';
import {PWAInstallButton} from './PWAInstallButton';

interface SideMenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenPaymentTab: (method: PaymentModalTab) => void;
  onOpenOrderLabel: () => void;
  settings: StoreSettings;
  onUpdateSettings: (next: StoreSettings) => void;
  media: MediaSettings;
  onUpdateMedia: (next: MediaSettings) => void;
  transactionCount: number;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const SideMenuDrawer: React.FC<SideMenuDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  onOpenPaymentTab,
  onOpenOrderLabel,
  settings,
  onUpdateSettings,
  media,
  onUpdateMedia,
  transactionCount,
  isFullscreen,
  onToggleFullscreen,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleNavigate = (tab: TabId) => {
    onSelectTab(tab);
    onClose();
  };

  const handleQuickPay = (method: PaymentModalTab) => {
    onClose();
    onOpenPaymentTab(method);
  };

  const handleQuickOrderLabel = () => {
    onClose();
    onOpenOrderLabel();
  };

  const quickActions: {
    id: string;
    label: string;
    icon: React.ComponentType<{className?: string}>;
    toneClass: string;
    onClick: () => void;
  }[] = [
    {
      id: 'cash',
      label: 'รับเงินสด',
      icon: Banknote,
      toneClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
      onClick: () => handleQuickPay('cash'),
    },
    {
      id: 'promptpay',
      label: 'QR พร้อมเพย์',
      icon: QrCode,
      toneClass: 'bg-[#0052A5] text-white hover:bg-[#00448A]',
      onClick: () => handleQuickPay('promptpay'),
    },
    {
      id: 'split',
      label: 'เงินสด+QR',
      icon: Split,
      toneClass: 'bg-violet-600 text-white hover:bg-violet-700',
      onClick: () => handleQuickPay('split'),
    },
    {
      id: 'calculator',
      label: 'เครื่องคิดเลข',
      icon: Calculator,
      toneClass: 'bg-amber-600 text-white hover:bg-amber-700',
      onClick: () => handleQuickPay('calculator'),
    },
    {
      id: 'order-label',
      label: 'พิมพ์ออเดอร์',
      icon: Printer,
      toneClass: 'bg-[#EA580C] text-white hover:bg-[#C2410C]',
      onClick: handleQuickOrderLabel,
    },
    {
      id: 'label-studio',
      label: 'กระดาษเปล่า',
      icon: FilePlus2,
      toneClass: 'bg-slate-800 text-white hover:bg-slate-900',
      onClick: () => handleNavigate('label-studio'),
    },
  ];

  const pageItems: {
    id: TabId;
    label: string;
    desc: string;
    icon: React.ComponentType<{className?: string}>;
  }[] = [
    {
      id: 'home',
      label: 'หน้าแรกคิดเงิน',
      desc: 'แป้นตัวเลขและเมนูด่วน',
      icon: Home,
    },
    {
      id: 'history',
      label: 'รายได้และประวัติบิล',
      desc: `${transactionCount} รายการที่บันทึกไว้`,
      icon: FileText,
    },
    {
      id: 'video',
      label: 'วิดีโอและข้อความวิ่ง',
      desc: 'ปรับแต่งแบนเนอร์โฆษณา',
      icon: PlaySquare,
    },
    {
      id: 'player',
      label: 'เครื่องเล่นวิดีโอ URL',
      desc: 'YouTube, MP4, ลิงก์ตรง',
      icon: Link2,
    },
    {
      id: 'settings',
      label: 'ตั้งค่าทั้งหมด',
      desc: 'บัญชีพร้อมเพย์ โลโก้ ชื่อร้าน',
      icon: Settings,
    },
  ];

  return (
    <div
      className={`fixed inset-0 z-50 ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
      aria-hidden={!isOpen}
    >
      {/* Dimmed Backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity duration-200 ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Responsive Unified Quick Hub: Bottom Sheet on Mobile, Right Slide Panel on Desktop */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="ศูนย์รวมเมนูและการตั้งค่า"
        className={`absolute inset-x-0 bottom-0 md:inset-x-auto md:inset-y-0 md:right-0 w-full md:w-[400px] max-h-[88dvh] md:max-h-none bg-white rounded-t-3xl md:rounded-none shadow-2xl flex flex-col pb-safe transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen
            ? 'translate-y-0 md:translate-x-0'
            : 'translate-y-full md:translate-y-0 md:translate-x-full'
        }`}
      >
        {/* Drag Handle (Mobile) & Top Brand Accent (Desktop) */}
        <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>
        <div className="hidden md:block h-1.5 w-full bg-[#00B14F] shrink-0" />

        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display font-extrabold text-base sm:text-lg text-[#1A1D1F] truncate">
              เมนูทั้งหมด & ทางลัดด่วน
            </h2>
            {(settings.driverName.trim() || settings.driverSubInfo?.trim()) && (
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {settings.driverName.trim()}
                {settings.driverName.trim() && settings.driverSubInfo?.trim() ? ' · ' : ''}
                {settings.driverSubInfo?.trim() ?? ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเมนู"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* 1. 1-Tap Instant Actions Grid (3x2) */}
          <div className="space-y-2">
            <p className="px-0.5 font-display text-xs font-bold text-slate-500">
              เรียกใช้ด่วนใน 1 แตะ (เปิดได้ทันที)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={act.onClick}
                    className={`min-h-[72px] rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-colors active:scale-[0.98] ${act.toneClass}`}
                  >
                    <Icon className="w-5 h-5 stroke-[2.2] shrink-0" />
                    <span className="font-display font-bold text-xs whitespace-nowrap">
                      {act.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Pages & Settings Navigation */}
          <div className="space-y-2">
            <p className="px-0.5 font-display text-xs font-bold text-slate-500">
              หน้าจอและเครื่องมือทั้งหมด
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {pageItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EAFBF1] border-[#00B14F]/40 text-[#00883D]'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-[#1A1D1F]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-[#00B14F] text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-bold text-sm truncate">{item.label}</p>
                      <p
                        className={`text-xs truncate ${
                          isActive ? 'text-[#00883D]/85' : 'text-slate-500'
                        }`}
                      >
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Quick Toggles */}
          <div className="space-y-2 pt-1 border-t border-slate-100">
            <p className="px-0.5 font-display text-xs font-bold text-slate-500">
              ตั้งค่าด่วน
            </p>

            <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 bg-white">
              <div className="px-3.5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {settings.soundEnabled ? (
                    <Volume2 className="w-5 h-5 text-[#00B14F] shrink-0" />
                  ) : (
                    <VolumeX className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                  <span className="font-display font-semibold text-sm text-[#1A1D1F] truncate">
                    เสียงปุ่มกดและรับเงิน
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.soundEnabled}
                  onClick={() =>
                    onUpdateSettings({...settings, soundEnabled: !settings.soundEnabled})
                  }
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    settings.soundEnabled ? 'bg-[#00B14F]' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                      settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="px-3.5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Film className="w-5 h-5 text-[#00B14F] shrink-0" />
                  <span className="font-display font-semibold text-sm text-[#1A1D1F] truncate">
                    เล่น VDO อัตโนมัติ
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={media.autoplay}
                  onClick={() => onUpdateMedia({...media, autoplay: !media.autoplay})}
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    media.autoplay ? 'bg-[#00B14F]' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                      media.autoplay ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="px-3.5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <QrCode
                    className={`w-5 h-5 shrink-0 ${
                      settings.floatingQrButtonEnabled !== false
                        ? 'text-[#00B14F]'
                        : 'text-slate-400'
                    }`}
                  />
                  <span className="font-display font-semibold text-sm text-[#1A1D1F] truncate">
                    ปุ่มไอคอน QR ลอยด้านล่าง
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.floatingQrButtonEnabled !== false}
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      floatingQrButtonEnabled: settings.floatingQrButtonEnabled === false,
                    })
                  }
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    settings.floatingQrButtonEnabled !== false ? 'bg-[#00B14F]' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                      settings.floatingQrButtonEnabled !== false
                        ? 'translate-x-5'
                        : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="flex-1 h-11 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-display font-semibold text-slate-700 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
                <span>{isFullscreen ? 'ย่อหน้าจอ' : 'แสดงเต็มจอ'}</span>
              </button>
              <PWAInstallButton />
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
