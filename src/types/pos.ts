export type TabId = 'home' | 'calculator' | 'player' | 'history' | 'settings' | 'video';

export type PaymentMethod = 'cash' | 'promptpay' | 'split';

export interface CalculatorState {
  display: string;
  storedValue: number | null;
  operator: '+' | '-' | '×' | '÷' | null;
  expression: string;
  shouldStartNew: boolean;
  resultShown: boolean;
}

export interface Transaction {
  id: string;
  receiptNo: string;
  createdAt: string; // ISO string
  totalAmount: number;
  method: PaymentMethod;
  cashReceived: number; // for cash or split cash part
  changeAmount: number;
  qrAmount: number; // for promptpay or split qr part
  cashPart: number; // actual cash applied toward total
  note?: string;
}

export interface StoreSettings {
  storeName: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  headerLogoDataUrl?: string;
  driverName: string;
  driverSubInfo?: string;
  footerText: string;
  promptPayId: string;
  promptPayAccountName: string;
  soundEnabled: boolean;
}

export type VideoSourceType = 'preset' | 'uploaded' | 'url';
export type MotionPresetId =
  | 'convenience-promo'
  | 'fresh-deals'
  | 'promptpay-guide'
  | 'cashless-coins'
  | 'aurora-wave'
  | 'express-ride'
  | 'cafe-warm'
  | 'orbit-tech'
  | 'grab-sticker-sheet';
export type MarqueeSpeed = 'slow' | 'medium' | 'fast';
export type MarqueeStyle = 'scroll' | 'fade' | 'static';
export type MarqueePosition = 'bottom' | 'top' | 'overlay';
export type MarqueeTheme = 'green' | 'orange' | 'dark';

export interface MediaSettings {
  sourceType: VideoSourceType;
  presetId: MotionPresetId;
  videoUrl: string;
  uploadedVideoName: string;
  autoplay: boolean;
  loop: boolean;
  muted: boolean;
  rotationEnabled: boolean;
  rotationIntervalSec: number;
  rotationSources: VideoSourceType[];
  marqueeEnabled: boolean;
  marqueeText: string;
  marqueeSpeed: MarqueeSpeed;
  marqueeStyle: MarqueeStyle;
  marqueePosition: MarqueePosition;
  marqueeTheme: MarqueeTheme;
}
