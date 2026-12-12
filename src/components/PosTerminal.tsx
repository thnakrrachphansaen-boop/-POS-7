import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Banknote,
  Calculator,
  Delete,
  FilePlus2,
  Keyboard,
  Printer,
  QrCode,
  ReceiptText,
  Settings,
  Split,
  X,
} from 'lucide-react';
import type {MediaSettings, Transaction} from '../types/pos';
import {formatBaht} from '../utils/format';
import {playClearBeep, playKeypadBeep} from '../utils/sound';
import {MediaBanner} from './MediaBanner';
import type {PaymentModalTab} from './PaymentModal';

interface PosTerminalProps {
  media: MediaSettings;
  uploadedVideoUrl: string | null;
  soundEnabled: boolean;
  recentTransactions: Transaction[];
  resetSignal: number;
  keypadFocusSignal?: number;
  onAmountChange?: (amount: number) => void;
  onCheckout: (amount: number, initialMethod: PaymentModalTab) => void;
  onOpenOrderLabel: () => void;
  onOpenBlankLabel: () => void;
  onOpenVideoStudio: () => void;
  onOpenUrlPlayer: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenQrSettings?: () => void;
  onOpenMenu?: () => void;
}

export const PosTerminal: React.FC<PosTerminalProps> = ({
  media,
  uploadedVideoUrl,
  soundEnabled,
  recentTransactions,
  resetSignal,
  keypadFocusSignal = 0,
  onAmountChange,
  onCheckout,
  onOpenOrderLabel,
  onOpenBlankLabel,
  onOpenVideoStudio,
  onOpenHistory,
  onOpenSettings,
  onOpenQrSettings,
}) => {
  const [inputStr, setInputStr] = useState<string>('0');
  const [isKeypadOpen, setIsKeypadOpen] = useState<boolean>(false);

  useEffect(() => {
    if (resetSignal > 0) {
      setInputStr('0');
      setIsKeypadOpen(false);
    }
  }, [resetSignal]);

  useEffect(() => {
    if (keypadFocusSignal > 0) {
      setIsKeypadOpen(true);
    }
  }, [keypadFocusSignal]);

  const currentEntry = parseFloat(inputStr) || 0;
  const totalDue = Math.round(currentEntry * 100) / 100;
  const isOverThreeDigits = Math.trunc(totalDue) >= 1000;

  useEffect(() => {
    onAmountChange?.(totalDue);
  }, [totalDue, onAmountChange]);

  const handleDigit = useCallback(
    (digit: string) => {
      playKeypadBeep(soundEnabled);
      setInputStr((prev) => {
        if (digit === '.') {
          if (prev.includes('.')) return prev;
          return prev + '.';
        }
        if (prev === '0') {
          if (digit === '0' || digit === '00') return '0';
          return digit;
        }
        const dotIdx = prev.indexOf('.');
        if (dotIdx !== -1) {
          const decimals = prev.slice(dotIdx + 1);
          if (decimals.length >= 2) return prev;
          if (digit === '00') {
            return decimals.length === 0 ? prev + '00' : prev + '0';
          }
        }
        const intPart = dotIdx !== -1 ? prev.slice(0, dotIdx) : prev;
        if (intPart.length >= 7 && dotIdx === -1) return prev;
        return prev + digit;
      });
    },
    [soundEnabled],
  );

  const handleAddQuickAmount = useCallback(
    (delta: number) => {
      playKeypadBeep(soundEnabled);
      setInputStr((prev) => {
        const cur = parseFloat(prev) || 0;
        const next = Math.min(9999999, Math.round((cur + delta) * 100) / 100);
        return next % 1 === 0 ? String(next) : next.toFixed(2);
      });
    },
    [soundEnabled],
  );

  const handleBackspace = useCallback(() => {
    playKeypadBeep(soundEnabled);
    setInputStr((prev) => {
      if (prev.length <= 1) return '0';
      const next = prev.slice(0, -1);
      return next === '' ? '0' : next;
    });
  }, [soundEnabled]);

  const handleClear = useCallback(() => {
    playClearBeep(soundEnabled);
    setInputStr('0');
  }, [soundEnabled]);

  useEffect(() => {
    if (!isKeypadOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        handleDigit('.');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setIsKeypadOpen(false);
      } else if (e.key === 'Enter' && totalDue > 0) {
        e.preventDefault();
        setIsKeypadOpen(false);
        onCheckout(totalDue, 'promptpay');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace, isKeypadOpen, onCheckout, totalDue]);

  const handleLaunchCheckout = (method: PaymentModalTab) => {
    playKeypadBeep(soundEnabled);
    setIsKeypadOpen(false);
    onCheckout(totalDue, method);
  };

  // Today's total summary
  const {todayTotal, todayCount} = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    let tTotal = 0;
    let tCount = 0;
    for (const tx of recentTransactions) {
      if (tx.createdAt.slice(0, 10) === todayStr) {
        tTotal += tx.totalAmount;
        tCount += 1;
      }
    }

    return {
      todayTotal: Math.round(tTotal * 100) / 100,
      todayCount: tCount,
    };
  }, [recentTransactions]);

  // All 9 Launcher Menu Cards — every core function directly visible on Home Screen
  const launcherCards: {
    id: string;
    title: string;
    subtitle?: string;
    extraText?: string;
    highlightSubtitle?: boolean;
    icon: React.ComponentType<{className?: string}>;
    cardClass: string;
    iconWrapClass: string;
    onClick: () => void;
  }[] = [
    {
      id: 'cash',
      title: 'รับเงินสด',
      subtitle: 'คิดเงินทอนไว',
      icon: Banknote,
      cardClass: 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700',
      iconWrapClass: 'bg-white/20 text-white',
      onClick: () => handleLaunchCheckout('cash'),
    },
    {
      id: 'promptpay',
      title: 'QR พร้อมเพย์',
      subtitle: totalDue > 0 ? 'สแกนตามยอด' : 'QR รับโอนทันที',
      icon: QrCode,
      cardClass: 'bg-[#0052A5] hover:bg-[#00448A] text-white border-[#003E7E]',
      iconWrapClass: 'bg-white/20 text-white',
      onClick: () => handleLaunchCheckout('promptpay'),
    },
    {
      id: 'split',
      title: 'เงินสด+QR',
      subtitle: 'แบ่งจ่ายผสม',
      icon: Split,
      cardClass: 'bg-violet-600 hover:bg-violet-700 text-white border-violet-700',
      iconWrapClass: 'bg-white/20 text-white',
      onClick: () => handleLaunchCheckout('split'),
    },
    {
      id: 'keypad',
      title: 'แป้นคิดเงิน',
      subtitle: totalDue > 0 ? formatBaht(totalDue) : 'แตะกรอกยอด',
      icon: Keyboard,
      cardClass: 'bg-[#00B14F] hover:bg-[#009944] text-white border-[#00883D]',
      iconWrapClass: 'bg-white/20 text-white',
      onClick: () => {
        playKeypadBeep(soundEnabled);
        setIsKeypadOpen(true);
      },
    },
    {
      id: 'calculator',
      title: 'เครื่องคิดเลข',
      subtitle: 'คำนวณ + − × ÷',
      icon: Calculator,
      cardClass: 'bg-amber-600 hover:bg-amber-700 text-white border-amber-700',
      iconWrapClass: 'bg-white/20 text-white',
      onClick: () => handleLaunchCheckout('calculator'),
    },
    {
      id: 'order-label',
      title: 'พิมพ์ออเดอร์',
      subtitle: 'ป้าย #GF / #GM',
      icon: Printer,
      cardClass: 'bg-[#EA580C] hover:bg-[#C2410C] text-white border-[#C2410C]',
      iconWrapClass: 'bg-white/20 text-white',
      onClick: onOpenOrderLabel,
    },
    {
      id: 'blank-label',
      title: 'กระดาษเปล่า',
      subtitle: 'ออกแบบป้ายอิสระ',
      icon: FilePlus2,
      cardClass: 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700',
      iconWrapClass: 'bg-white/20 text-white',
      onClick: onOpenBlankLabel,
    },
    {
      id: 'today-summary',
      title: 'ยอดรับชำระวันนี้',
      subtitle: formatBaht(todayTotal),
      extraText: `${todayCount} บิล`,
      highlightSubtitle: true,
      icon: ReceiptText,
      cardClass: 'bg-white hover:bg-[#EAFBF1]/60 text-[#1A1D1F] border-2 border-[#00B14F]/35',
      iconWrapClass: 'bg-[#EAFBF1] text-[#00883D]',
      onClick: onOpenHistory,
    },
    {
      id: 'settings',
      title: 'ตั้งค่าระบบQR',
      icon: Settings,
      cardClass: 'bg-slate-700 hover:bg-slate-800 text-white border-slate-800',
      iconWrapClass: 'bg-white/20 text-white',
      onClick: onOpenQrSettings ?? onOpenSettings,
    },
  ];

  return (
    <>
      <div className="w-full h-full min-h-0 flex flex-col gap-2 sm:gap-2.5 lg:grid lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-4">
        {/* 1. Locked Read-Only Multi-Compartment Payment Amount Display */}
        <div
          className="w-full shrink-0 lg:col-span-6 lg:col-start-7 lg:row-start-1 rounded-2xl overflow-hidden border-2 border-[#00B14F] bg-white shadow-xs select-none"
          aria-label="ยอดชำระสุทธิ"
        >
          <div className="flex items-stretch h-[58px] sm:h-[68px] lg:h-[74px] divide-x divide-[#00B14F]/20">
            {/* Compartment 1: Professional Label (Green Surface) */}
            <div className="bg-[#00883D] text-white px-2.5 sm:px-5 py-2 flex flex-col justify-center shrink-0">
              <span className="font-display font-extrabold text-xs sm:text-base tracking-wide whitespace-nowrap leading-tight">
                ยอดชำระสุทธิ
              </span>
              <span className="font-display font-medium text-[9.5px] sm:text-[11px] text-emerald-100 whitespace-nowrap leading-tight mt-0.5">
                จำนวนเงินที่ต้องจ่าย
              </span>
            </div>

            {/* Compartment 2: Locked Numeric Total (Crisp White Surface) */}
            <div className="flex-1 min-w-0 bg-white px-2.5 sm:px-5 py-2 flex items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span
                className={`ml-auto font-mono-tabular font-black text-2xl sm:text-4xl text-[#1A1D1F] tabular-nums whitespace-nowrap leading-none ${
                  isOverThreeDigits ? 'tracking-tighter' : 'tracking-tight'
                }`}
                data-testid="amount-display"
              >
                {formatBaht(totalDue, false)}
              </span>
            </div>

            {/* Compartment 3: Currency Unit "บาท" (Soft Emerald Tint Surface) */}
            <div className="bg-[#EAFBF1] px-2.5 sm:px-4 py-2 flex items-center justify-center shrink-0">
              <span className="font-display font-extrabold text-sm sm:text-lg text-[#00883D] whitespace-nowrap">
                บาท
              </span>
            </div>
          </div>
        </div>

        {/* 2. Video & Motion Banner (Adapts smoothly to fill available space) */}
        <div className="flex-[1] min-h-[104px] lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:h-full lg:min-h-0">
          <MediaBanner
            media={media}
            uploadedVideoUrl={uploadedVideoUrl}
            fillHeight
            onOpenStudio={onOpenVideoStudio}
          />
        </div>

        {/* 3. All-in-One Launcher Menu Hub (3x3 Cards — Fits 100% Viewport Without Scroll) */}
        <div className="flex-[1.55] min-h-0 lg:col-span-6 lg:col-start-7 lg:row-start-2 lg:h-full bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-3.5 shadow-xs flex flex-col gap-1.5 sm:gap-2.5">
          <div className="flex items-center justify-between gap-2 px-0.5 shrink-0">
            <h2 className="font-display font-extrabold text-xs sm:text-base text-[#1A1D1F]">
              ศูนย์รวมเมนูและฟังก์ชัน
            </h2>
          </div>

          <div className="grid grid-cols-3 grid-rows-3 flex-1 min-h-0 gap-1.5 sm:gap-2.5">
            {launcherCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={card.onClick}
                  className={`h-full min-h-[56px] rounded-xl sm:rounded-2xl border p-1.5 sm:p-2.5 flex flex-col items-center justify-center gap-0.5 sm:gap-1 text-center shadow-2xs pos-key cursor-pointer transition-all active:scale-[0.98] ${card.cardClass}`}
                >
                  <div
                    className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${card.iconWrapClass}`}
                  >
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2]" />
                  </div>
                  <div className="flex flex-col items-center leading-tight min-w-0 w-full mt-0.5">
                    <span
                      className={`font-display font-extrabold ${
                        card.subtitle
                          ? 'text-[11px] sm:text-sm truncate max-w-full'
                          : 'text-[11px] sm:text-sm leading-snug line-clamp-2'
                      }`}
                    >
                      {card.title}
                    </span>
                    {card.subtitle && (
                      <span
                        className={`mt-0.5 tabular-nums truncate max-w-full ${
                          card.highlightSubtitle
                            ? 'font-mono-tabular font-black text-[11px] sm:text-sm text-[#00883D]'
                            : 'font-display font-medium text-[9.5px] sm:text-[11px] opacity-85'
                        }`}
                      >
                        {card.subtitle}
                      </span>
                    )}
                    {card.extraText && (
                      <span className="font-display font-bold text-[9px] sm:text-[10px] text-slate-500 leading-none mt-0.5 tabular-nums">
                        {card.extraText}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pop-up Numeric Keypad Bottom Sheet (Option 3 Signature Interaction) */}
      {isKeypadOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="แป้นพิมพ์ตัวเลขคิดเงิน"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col pb-safe animate-fadeIn">
            {/* Drag Handle (Mobile) */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300" />
            </div>

            {/* Pop-up Keypad Header & Live Amount Readout */}
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
              <div className="min-w-0">
                <span className="font-display font-bold text-xs text-slate-500 block">
                  กรอกจำนวนเงินที่ต้องชำระ
                </span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-mono-tabular font-black text-3xl sm:text-4xl text-[#1A1D1F] tabular-nums tracking-tight">
                    {formatBaht(totalDue, false)}
                  </span>
                  <span className="font-display font-extrabold text-base sm:text-lg text-[#00883D]">
                    บาท
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsKeypadOpen(false)}
                aria-label="ปิดแป้นตัวเลข"
                className="w-9 h-9 rounded-full bg-slate-200/80 hover:bg-slate-300 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 sm:p-4 space-y-3">
              {/* Quick Add Chips (+20 / +50 / +100 / +500) */}
              <div className="grid grid-cols-4 gap-2">
                {[20, 50, 100, 500].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleAddQuickAmount(val)}
                    className="h-9 rounded-xl bg-[#EAFBF1] hover:bg-[#D7F5E3] border border-[#00B14F]/25 text-[#00883D] font-mono-tabular font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                  >
                    +฿{val}
                  </button>
                ))}
              </div>

              {/* Ergonomic 4x4 Numeric Keypad */}
              <div className="grid grid-cols-4 gap-2">
                {['7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDigit(d)}
                    className="h-13 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-extrabold text-2xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleClear}
                  className="h-13 rounded-2xl bg-[#EAFBF1] border border-[#BBF7D0] hover:bg-[#D7F5E3] font-display font-extrabold text-sm text-[#00883D] pos-key cursor-pointer whitespace-nowrap"
                >
                  ล้างค่า
                </button>

                {['4', '5', '6'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDigit(d)}
                    className="h-13 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="ลบตัวเลขล่าสุด"
                  className="h-13 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] hover:bg-[#FECACA] flex items-center justify-center text-[#DC2626] pos-key cursor-pointer"
                >
                  <Delete className="w-6 h-6 stroke-[2.2]" />
                </button>

                <div className="col-span-3 grid grid-cols-3 gap-2">
                  {['1', '2', '3'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleDigit(d)}
                      className="h-13 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
                    >
                      {d}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => handleDigit('0')}
                    className="h-13 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDigit('00')}
                    className="h-13 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
                  >
                    00
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDigit('.')}
                    aria-label="จุดทศนิยม"
                    className="h-13 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl text-[#1A1D1F] pos-key cursor-pointer"
                  >
                    .
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleLaunchCheckout('promptpay')}
                  className="row-span-2 h-full min-h-[110px] rounded-2xl bg-gradient-to-b from-[#00C853] to-[#00B14F] hover:from-[#00D259] hover:to-[#009F47] text-white flex flex-col items-center justify-center gap-1.5 p-2 pos-key-grab cursor-pointer transition-all select-none"
                >
                  <QrCode className="w-7 h-7 stroke-[2.2] shrink-0" />
                  <span className="font-display font-extrabold text-sm leading-tight whitespace-nowrap">
                    รับชำระเงิน
                  </span>
                  <span className="font-display font-semibold text-[10px] text-emerald-100 whitespace-nowrap">
                    {totalDue > 0 ? 'แสดง QR' : 'ไม่ระบุยอด'}
                  </span>
                </button>
              </div>

              {/* Direct Channel Launchers Inside Pop-up */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleLaunchCheckout('cash')}
                  className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Banknote className="w-4 h-4 shrink-0" />
                  <span>เงินสด</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchCheckout('split')}
                  className="h-11 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Split className="w-4 h-4 shrink-0" />
                  <span>เงินสด+QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchCheckout('calculator')}
                  className="h-11 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Calculator className="w-4 h-4 shrink-0" />
                  <span>คิดเลข +−×÷</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
