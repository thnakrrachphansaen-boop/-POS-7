import React, {useCallback, useEffect, useState} from 'react';
import {Banknote, CheckCircle2, Delete, Plus, QrCode, Split} from 'lucide-react';
import type {MediaSettings, PaymentMethod, Transaction} from '../types/pos';
import {formatBaht, formatThaiDateTime, getPaymentMethodLabel} from '../utils/format';
import {playClearBeep, playKeypadBeep} from '../utils/sound';
import {MediaBanner} from './MediaBanner';

interface PosTerminalProps {
  media: MediaSettings;
  uploadedVideoUrl: string | null;
  soundEnabled: boolean;
  recentTransactions: Transaction[];
  resetSignal: number;
  onCheckout: (amount: number, initialMethod: PaymentMethod) => void;
  onOpenVideoStudio: () => void;
  onOpenHistory: () => void;
}

export const PosTerminal: React.FC<PosTerminalProps> = ({
  media,
  uploadedVideoUrl,
  soundEnabled,
  recentTransactions,
  resetSignal,
  onCheckout,
  onOpenVideoStudio,
  onOpenHistory,
}) => {
  const [inputStr, setInputStr] = useState<string>('0');
  const [accumulatedItems, setAccumulatedItems] = useState<number[]>([]);

  useEffect(() => {
    if (resetSignal > 0) {
      setInputStr('0');
      setAccumulatedItems([]);
    }
  }, [resetSignal]);

  const currentEntry = parseFloat(inputStr) || 0;
  const accumulatedSum = accumulatedItems.reduce((sum, n) => sum + n, 0);
  const totalDue = Math.round((accumulatedSum + currentEntry) * 100) / 100;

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
    setAccumulatedItems([]);
  }, [soundEnabled]);

  const handleAddItem = useCallback(() => {
    if (currentEntry <= 0) return;
    playKeypadBeep(soundEnabled);
    setAccumulatedItems((prev) => [...prev, currentEntry]);
    setInputStr('0');
  }, [currentEntry, soundEnabled]);

  const handleQuickAdd = useCallback(
    (amount: number) => {
      playKeypadBeep(soundEnabled);
      setInputStr((prev) => {
        const cur = parseFloat(prev) || 0;
        const next = Math.round((cur + amount) * 100) / 100;
        return next % 1 === 0 ? String(next) : next.toFixed(2);
      });
    },
    [soundEnabled],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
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
        handleClear();
      } else if (e.key === '+') {
        e.preventDefault();
        handleAddItem();
      } else if (e.key === 'Enter' && totalDue > 0) {
        e.preventDefault();
        onCheckout(totalDue, 'promptpay');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace, handleClear, handleAddItem, onCheckout, totalDue]);

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
      {/* Left / Top Column: Video Banner + Desktop Recent Transactions */}
      <div className="lg:col-span-6 flex flex-col gap-4">
        <MediaBanner
          media={media}
          uploadedVideoUrl={uploadedVideoUrl}
          onOpenStudio={onOpenVideoStudio}
        />

        {/* Desktop Recent Bills Card */}
        <div className="hidden lg:flex flex-col gap-3 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-[#1A1D1F]">
              รายการรับชำระล่าสุด
            </h3>
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-xs font-semibold text-[#00B14F] hover:underline cursor-pointer whitespace-nowrap"
            >
              ดูประวัติทั้งหมด
            </button>
          </div>
          {recentTransactions.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">ยังไม่มีประวัติการรับชำระในวันนี้</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTransactions.slice(0, 4).map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00B14F] shrink-0" />
                    <span className="font-mono-tabular text-slate-800 font-medium">{tx.receiptNo}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500 truncate">{getPaymentMethodLabel(tx.method)}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-slate-400 hidden xl:inline">{formatThaiDateTime(tx.createdAt)}</span>
                    <span className="font-mono-tabular font-bold text-[#1A1D1F]">
                      {formatBaht(tx.totalAmount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right / Main Register Column: Amount Display + Swapped Ergonomic Keypad + Direct Pay Actions */}
      <div className="lg:col-span-6 flex flex-col gap-3">
        <div className="w-full rounded-2xl overflow-hidden border-2 border-[#00B14F] bg-white shadow-xs">
          <div className="bg-[#00B14F] px-4 py-2 flex items-center justify-between">
            <span className="w-16 hidden sm:block" />
            <h2 className="font-display font-bold text-sm sm:text-base text-white tracking-wide text-center flex-1">
              ยอดที่ต้องชำระ
            </h2>
            <div className="w-16 flex justify-end">
              {accumulatedItems.length > 0 && (
                <span className="text-[11px] font-semibold text-white/95 tabular-nums whitespace-nowrap">
                  +{accumulatedItems.length} รายการ
                </span>
              )}
            </div>
          </div>

          <div className="px-4 py-3 sm:py-4 flex flex-col items-center justify-center bg-white">
            <div className="flex items-baseline justify-center gap-2.5 w-full overflow-hidden">
              <span className="font-display font-extrabold text-4xl sm:text-5xl text-[#00B14F] select-none">
                ฿
              </span>
              <span
                className="font-display font-extrabold text-4xl sm:text-5xl text-[#1A1D1F] tabular-nums tracking-tight truncate"
                data-testid="amount-display"
              >
                {formatBaht(totalDue, false)}
              </span>
            </div>

            {accumulatedItems.length > 0 && (
              <div className="mt-1.5 text-xs text-slate-500 tabular-nums flex items-center gap-1.5 flex-wrap justify-center">
                <span>รวมยอดสะสม {formatBaht(accumulatedSum)}</span>
                <span>+</span>
                <span className="font-semibold text-[#00B14F]">{formatBaht(currentEntry)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Quick Fare Chips + Add Item (Spacious 5-column strip) */}
        <div className="grid grid-cols-5 gap-2">
          {[20, 50, 100, 500].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => handleQuickAdd(val)}
              className="h-11 rounded-xl bg-white border border-slate-200 hover:border-[#00B14F]/50 hover:bg-[#EAFBF1] text-xs sm:text-sm font-display font-semibold text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
            >
              +{val}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddItem}
            disabled={currentEntry <= 0}
            className="h-11 rounded-xl bg-[#EAFBF1] border border-[#00B14F]/30 hover:bg-[#D7F5E3] disabled:opacity-45 text-xs sm:text-sm font-display font-bold text-[#00883D] flex items-center justify-center gap-0.5 pos-key cursor-pointer whitespace-nowrap"
            title="บวกเพิ่มรายการถัดไป"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>บวก</span>
          </button>
        </div>

        {/* Main 4x4 Ergonomic Keypad (Clear moved to top-right away from Pay; Backspace in middle; . next to 0/00) */}
        <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
          {['7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-14 sm:h-16 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl sm:text-3xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="h-14 sm:h-16 rounded-2xl bg-[#EAFBF1] border border-[#BBF7D0] hover:bg-[#D7F5E3] font-display font-bold text-sm sm:text-base text-[#00883D] pos-key cursor-pointer whitespace-nowrap"
          >
            ล้างค่า
          </button>

          {['4', '5', '6'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-14 sm:h-16 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl sm:text-3xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="ลบตัวเลขล่าสุด"
            className="h-14 sm:h-16 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] hover:bg-[#FECACA] flex items-center justify-center text-[#DC2626] pos-key cursor-pointer"
          >
            <Delete className="w-6 h-6 stroke-[2.2]" />
          </button>

          <div className="col-span-3 grid grid-cols-3 gap-2.5 sm:gap-3">
            {['1', '2', '3'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-14 sm:h-16 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl sm:text-3xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
              >
                {d}
              </button>
            ))}

            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-14 sm:h-16 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl sm:text-3xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => handleDigit('00')}
              className="h-14 sm:h-16 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl sm:text-3xl text-[#1A1D1F] tabular-nums pos-key cursor-pointer"
            >
              00
            </button>
            <button
              type="button"
              onClick={() => handleDigit('.')}
              aria-label="จุดทศนิยม"
              className="h-14 sm:h-16 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 font-display font-bold text-2xl sm:text-3xl text-[#1A1D1F] pos-key cursor-pointer"
            >
              .
            </button>
          </div>

          <button
            type="button"
            disabled={totalDue <= 0}
            onClick={() => onCheckout(totalDue, 'promptpay')}
            className="row-span-2 h-full min-h-[122px] sm:min-h-[140px] rounded-2xl bg-gradient-to-b from-[#00C853] to-[#00B14F] hover:from-[#00D259] hover:to-[#009F47] disabled:opacity-45 text-white flex flex-col items-center justify-center gap-1.5 px-2 pos-key-grab cursor-pointer"
          >
            <QrCode className="w-8 h-8 sm:w-9 sm:h-9 stroke-[2.2]" />
            <div className="flex flex-col items-center leading-tight">
              <span className="font-display font-bold text-sm sm:text-base whitespace-nowrap">
                รับชำระเงิน
              </span>
              <span className="font-display font-medium text-[11px] text-emerald-50 whitespace-nowrap">
                แสดง QR / เงินสด
              </span>
            </div>
          </button>
        </div>

        {/* Direct Thumb-Zone Payment Channels (Cash / PromptPay QR / Split) */}
        <div className="grid grid-cols-3 gap-2.5 pt-0.5">
          <button
            type="button"
            disabled={totalDue <= 0}
            onClick={() => onCheckout(totalDue, 'cash')}
            className="h-13 sm:h-14 rounded-2xl bg-white border border-slate-200 hover:border-[#00B14F]/50 hover:bg-[#EAFBF1] text-xs sm:text-sm font-display font-bold text-[#1A1D1F] flex items-center justify-center gap-1.5 disabled:opacity-45 pos-key cursor-pointer whitespace-nowrap px-2"
          >
            <Banknote className="w-4 h-4 sm:w-5 sm:h-5 text-[#00B14F] shrink-0" />
            <span>เงินสด</span>
          </button>
          <button
            type="button"
            disabled={totalDue <= 0}
            onClick={() => onCheckout(totalDue, 'promptpay')}
            className="h-13 sm:h-14 rounded-2xl bg-[#EAFBF1] border border-[#00B14F]/40 hover:bg-[#D7F5E3] text-xs sm:text-sm font-display font-bold text-[#00883D] flex items-center justify-center gap-1.5 disabled:opacity-45 pos-key cursor-pointer whitespace-nowrap px-2"
          >
            <QrCode className="w-4 h-4 sm:w-5 sm:h-5 text-[#00883D] shrink-0" />
            <span>QR พร้อมเพย์</span>
          </button>
          <button
            type="button"
            disabled={totalDue <= 0}
            onClick={() => onCheckout(totalDue, 'split')}
            className="h-13 sm:h-14 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-xs sm:text-sm font-display font-bold text-[#1A1D1F] flex items-center justify-center gap-1.5 disabled:opacity-45 pos-key cursor-pointer whitespace-nowrap px-2"
          >
            <Split className="w-4 h-4 sm:w-5 sm:h-5 text-[#1A1D1F] shrink-0" />
            <span>เงินสด+QR</span>
          </button>
        </div>
      </div>
    </div>
  );
};
