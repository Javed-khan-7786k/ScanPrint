export type PrintColorMode = 'bw' | 'color';
export type PaperSize = 'A4' | 'A3' | 'Legal';
export type PrintSides = 'single' | 'double';
export type OrderStatus = 'queued' | 'printing' | 'printed' | 'expired' | 'deleted';

export interface RateCard {
  bwPerPage: number;
  colorPerPage: number;
  scanPerPage: number;
  laminationPerDoc: number;
}

export interface Shop {
  id: string;
  slotLabel: string;
  name: string;
  tagline: string;
  address: string;
  ownerInitial: string;
  ownerName: string;
  rates: RateCard;
  createdAt: number;
}

export interface PrintOrder {
  id: string;
  tokenCode: string;
  shopId: string;
  fileName: string;
  storedFileName: string | null;
  mimeType: string;
  fileSizeBytes: number;
  pageCount: number;
  copies: number;
  printType: PrintColorMode;
  paperSize: PaperSize;
  sides: PrintSides;
  pageRange: string;
  lamination: boolean;
  customerName: string;
  note: string;
  estimatedPrice: number;
  accessDurationSec: number;
  createdAt: number;
  expiresAt: number;
  printedAt: number | null;
  deletedAt: number | null;
  status: OrderStatus;
  fileDeleted: boolean;
}

export interface SampleDocument {
  id: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  pageCount: number;
  badge: 'PDF' | 'JPG';
  description: string;
}
