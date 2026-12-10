import React from 'react';
import {Delete, RotateCcw} from 'lucide-react';
import type {CalculatorState} from '../types/pos';

interface CalculatorViewProps {
  state: CalculatorState;
  onChange: (next: CalculatorState) => void;
}

const formatNumber = (value: number) =>
  Number.isFinite(value)
    ? String(Number(value.toFixed(8)))
    : 'คำนวณไม่ได้';

export const CalculatorView: React.FC<CalculatorViewProps> = ({state, onChange}) => {
  const enterDigit = (digit: string) => {
    const nextDisplay = state.shouldStartNew
      ? digit === '.' ? '0.' : digit
      : digit === '.'
        ? state.display.includes('.') ? state.display : state.display + '.'
        : state.display === '0' ? digit : state.display + digit;
    onChange({...state, display: nextDisplay, shouldStartNew: false, resultShown: false});
  };

  const chooseOperator = (operator: '+' | '-' | '×' | '÷') => {
    const value = Number(state.display);
    if (state.operator && state.storedValue !== null && !state.shouldStartNew) {
      const result = calculate(state.storedValue, value, state.operator);
      onChange({
        ...state,
        display: formatNumber(result),
        storedValue: result,
        operator,
        expression: `${formatNumber(result)} ${operator}`,
        shouldStartNew: true,
        resultShown: false,
      });
      return;
    }
    onChange({
      ...state,
      storedValue: value,
      operator,
      expression: `${formatNumber(value)} ${operator}`,
      shouldStartNew: true,
      resultShown: false,
    });
  };

  const calculateNow = () => {
    if (state.storedValue === null || !state.operator || state.shouldStartNew) return;
    const right = Number(state.display);
    const result = calculate(state.storedValue, right, state.operator);
    const resultText = formatNumber(result);
    onChange({
      display: resultText,
      storedValue: null,
      operator: null,
      expression: `${formatNumber(state.storedValue)} ${state.operator} ${formatNumber(right)} = ${resultText}`,
      shouldStartNew: true,
      resultShown: true,
    });
  };

  const clear = () => onChange({
    display: '0',
    storedValue: null,
    operator: null,
    expression: '',
    shouldStartNew: false,
    resultShown: false,
  });

  const backspace = () => {
    if (state.shouldStartNew || state.resultShown) return;
    const next = state.display.length <= 1 ? '0' : state.display.slice(0, -1);
    onChange({...state, display: next === '-' ? '0' : next});
  };

  const keys: {label: string; action: () => void; style?: string; icon?: boolean; wide?: boolean}[] = [
    {label: 'AC', action: clear, style: 'bg-rose-50 border-rose-200 text-rose-600'},
    {label: 'ลบ', action: backspace, style: 'bg-slate-100 border-slate-200 text-slate-700', icon: true},
    {label: '÷', action: () => chooseOperator('÷'), style: 'bg-emerald-50 border-emerald-200 text-emerald-700'},
    {label: '×', action: () => chooseOperator('×'), style: 'bg-emerald-50 border-emerald-200 text-emerald-700'},
    {label: '7', action: () => enterDigit('7')},
    {label: '8', action: () => enterDigit('8')},
    {label: '9', action: () => enterDigit('9')},
    {label: '−', action: () => chooseOperator('-'), style: 'bg-emerald-50 border-emerald-200 text-emerald-700'},
    {label: '4', action: () => enterDigit('4')},
    {label: '5', action: () => enterDigit('5')},
    {label: '6', action: () => enterDigit('6')},
    {label: '+', action: () => chooseOperator('+'), style: 'bg-emerald-50 border-emerald-200 text-emerald-700'},
    {label: '1', action: () => enterDigit('1')},
    {label: '2', action: () => enterDigit('2')},
    {label: '3', action: () => enterDigit('3')},
    {label: '=', action: calculateNow, style: 'bg-[#00B14F] border-[#00B14F] text-white'},
    {label: '0', action: () => enterDigit('0'), wide: true},
    {label: '.', action: () => enterDigit('.')}
  ];

  return (
    <section className="mx-auto w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-emerald-700">เครื่องคิดเลขแยกหน้า</p>
          <h2 className="font-display text-xl font-extrabold text-slate-900">คำนวณตัวเลข</h2>
        </div>
        <button type="button" onClick={clear} className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">
          <RotateCcw className="h-4 w-4" /> เริ่มใหม่
        </button>
      </div>

      <div className="mb-4 min-h-32 rounded-2xl border border-emerald-100 bg-[#F3FBF6] px-4 py-4 text-right">
        <p className="min-h-7 break-all text-sm font-medium text-slate-500" aria-live="polite">
          {state.expression || 'ตัวอย่าง 123 + 456 = 579'}
        </p>
        <p className="mt-2 break-all font-mono text-4xl font-extrabold tabular-nums text-slate-900" aria-live="polite">
          {state.display}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {keys.map((key, index) => (
          <button
            key={key.label + index}
            type="button"
            onClick={key.action}
            className={`pos-key flex h-16 items-center justify-center rounded-2xl border text-xl font-bold tabular-nums transition active:scale-[0.98] ${key.wide ? 'col-span-2' : ''} ${key.style ?? 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'}`}
          >
            {key.icon ? <Delete className="h-6 w-6" /> : key.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-slate-400">กดตัวเลข เลือกเครื่องหมาย แล้วกด = เพื่อแสดงสมการและผลลัพธ์</p>
    </section>
  );
};

function calculate(left: number, right: number, operator: '+' | '-' | '×' | '÷') {
  if (operator === '+') return left + right;
  if (operator === '-') return left - right;
  if (operator === '×') return left * right;
  return right === 0 ? Number.NaN : left / right;
}
