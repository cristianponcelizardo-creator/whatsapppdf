import React, { useState } from 'react';
import { Search, Calendar, FileText, Send, Trash2, Filter, Download, ExternalLink } from 'lucide-react';
import { TransactionHistoryItem, DocType } from '../types';

interface SendHistoryProps {
  history: TransactionHistoryItem[];
  onClearHistory: () => void;
  isLoading: boolean;
}

export default function SendHistory({ history, onClearHistory, isLoading }: SendHistoryProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | DocType>('all');

  // Filter history based on search term and active tab filter
  const filteredHistory = history.filter((item) => {
    const matchesSearch =
      item.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.clientPhone.includes(searchTerm) ||
      item.docNumber.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesFilter = activeFilter === 'all' || item.docType === activeFilter;

    return matchesSearch && matchesFilter;
  });

  const getDocTypeBadge = (type: DocType) => {
    switch (type) {
      case 'presupuesto':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-teal-50 border border-teal-200 text-teal-700">
            📄 Presupuesto
          </span>
        );
      case 'recordatorio':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 border border-amber-200 text-amber-700">
            ⏰ Recordatorio
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 border border-blue-200 text-blue-700">
            🧾 Factura
          </span>
        );
    }
  };

  const getDocTypeColor = (type: DocType) => {
    switch (type) {
      case 'presupuesto':
        return 'border-l-4 border-l-teal-500';
      case 'recordatorio':
        return 'border-l-4 border-l-amber-500';
      default:
        return 'border-l-4 border-l-blue-500';
    }
  };

  const formatDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'N/A';
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-md p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-slate-100 text-slate-700 rounded-lg">
            <Calendar className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-800">Historial de Envíos</h3>
            <p className="text-[10px] text-slate-500">Registro de comprobantes y notificaciones</p>
          </div>
        </div>

        {history.length > 0 && (
          <button
            onClick={onClearHistory}
            disabled={isLoading}
            className="text-[10px] font-bold text-red-500 hover:text-red-600 flex items-center gap-1 transition-colors self-end sm:self-center disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Vaciar historial
          </button>
        )}
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por cliente, teléfono o documento..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs rounded-xl border border-slate-200 pl-9 pr-4 py-2.5 text-slate-700 focus:border-blue-500 focus:outline-hidden"
          />
        </div>

        {/* Filter chips */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-2 rounded-xl text-[10px] font-bold border whitespace-nowrap transition-all ${
              activeFilter === 'all'
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Todos ({history.length})
          </button>
          {(['factura', 'presupuesto', 'recordatorio'] as DocType[]).map((type) => {
            const count = history.filter((item) => item.docType === type).length;
            return (
              <button
                key={type}
                onClick={() => setActiveFilter(type)}
                className={`px-3 py-2 rounded-xl text-[10px] font-bold border capitalize whitespace-nowrap transition-all ${
                  activeFilter === type
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {type === 'factura' ? 'Facturas' : type === 'presupuesto' ? 'Presupuestos' : 'Recordatorios'} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* History Items */}
      {filteredHistory.length === 0 ? (
        <div className="text-center py-8 border border-dashed border-slate-200 rounded-xl space-y-2 bg-slate-50/20">
          <div className="p-3 bg-slate-50 rounded-full w-fit mx-auto text-slate-400">
            <FileText className="h-6 w-6" />
          </div>
          <p className="text-xs font-semibold text-slate-600">No se encontraron registros</p>
          <p className="text-[10px] text-slate-400 max-w-[250px] mx-auto leading-normal">
            {history.length === 0
              ? 'Aún no se ha realizado ningún envío. Comienza cargando un archivo PDF arriba.'
              : 'Intenta cambiar los filtros o el término de búsqueda.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
          {filteredHistory.map((item) => (
            <div
              key={item.id}
              className={`p-3.5 bg-white border border-slate-200/60 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs hover:border-slate-300 transition-all ${getDocTypeColor(
                item.docType
              )}`}
            >
              {/* Item Details */}
              <div className="space-y-1 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-800">{item.clientName}</span>
                  {getDocTypeBadge(item.docType)}
                  <span className="text-[10px] font-mono text-slate-400">N° {item.docNumber}</span>
                </div>
                
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500 font-medium">
                  <span>Tel: <span className="font-mono">{item.clientPhone}</span></span>
                  <span className="text-slate-300">|</span>
                  <span>Importe: <span className="font-bold text-slate-700">${item.amount.toFixed(2)}</span></span>
                  <span className="text-slate-300">|</span>
                  <span className="flex items-center gap-1 text-[9px] text-slate-400">
                    <Calendar className="h-3 w-3" /> {formatDate(item.sentAt)}
                  </span>
                </div>

                {/* Optional Agent Thoughts block */}
                {item.agentThoughts && (
                  <p className="text-[9px] text-slate-400 line-clamp-1 italic bg-slate-50 p-1.5 rounded-md border border-slate-100">
                    💡 {item.agentThoughts}
                  </p>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1.5 self-end md:self-center">
                {/* Download / Open PDF */}
                <a
                  href={item.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1.5 text-slate-600 hover:text-slate-800 hover:bg-slate-50 border border-slate-200 rounded-lg transition-all flex items-center gap-1 text-[10px] font-bold shadow-xs"
                  title="Visualizar PDF"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> PDF
                </a>

                {/* Re-send to WhatsApp */}
                <a
                  href={`https://api.whatsapp.com/send?phone=${item.clientPhone.replace(/\D/g, '')}&text=${encodeURIComponent(
                    item.messageText
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1.5 text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-100 rounded-lg transition-all flex items-center gap-1 text-[10px] font-bold shadow-xs"
                  title="Re-enviar por WhatsApp"
                >
                  <Send className="h-3.5 w-3.5" /> Enviar
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
