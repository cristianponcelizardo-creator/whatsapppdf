export type DocType = 'presupuesto' | 'factura' | 'recordatorio';

export interface PDFItem {
  description: string;
  quantity: number;
  price: number;
}

export interface ExtractedMetadata {
  clientName: string;
  clientPhone: string;
  docNumber: string;
  amount: number;
  dueDate: string;
  items: PDFItem[];
  notes?: string;
}

export interface PDFDocumentData {
  id: string;
  fileName: string;
  fileType: string;
  url: string;
  createdAt: string;
  metadata?: ExtractedMetadata;
}

export interface TransactionHistoryItem {
  id: string;
  docType: DocType;
  clientName: string;
  clientPhone: string;
  amount: number;
  docNumber: string;
  messageText: string;
  pdfUrl: string;
  status: 'draft' | 'sent';
  sentAt: string;
  agentThoughts?: string;
  pdfId?: string;
}

export interface PDFGenerationRequest {
  docType: DocType;
  clientName: string;
  clientPhone: string;
  docNumber: string;
  dueDate: string;
  items: PDFItem[];
  notes?: string;
}
