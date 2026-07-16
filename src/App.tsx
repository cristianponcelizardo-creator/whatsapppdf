import React, { useState, useEffect } from 'react';
import { Upload, ShieldCheck, Heart, Trash2, Send } from 'lucide-react';
import DocumentUpload from './components/DocumentUpload';
import AgentConsole from './components/AgentConsole';
import SendHistory from './components/SendHistory';
import { PDFDocumentData, TransactionHistoryItem, DocType } from './types';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [pdfData, setPdfData] = useState<PDFDocumentData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Workspace active fields
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [suggestedMessage, setSuggestedMessage] = useState('');
  const [agentThoughts, setAgentThoughts] = useState('');
  const [docType, setDocType] = useState<DocType>('factura');
  
  // Status check
  const [agentStatus, setAgentStatus] = useState<{ status: string; hasGeminiKey: boolean } | null>(null);
  
  // Send History List
  const [history, setHistory] = useState<TransactionHistoryItem[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [successNotification, setSuccessNotification] = useState<string | null>(null);

  // Auto-generate the message text based on the user's template
  useEffect(() => {
    if (pdfData) {
      const name = clientName.trim() || 'Cliente';
      
      let docTitle = 'Presupuesto';
      let prep = 'el';
      let docLower = 'presupuesto';
      
      if (docType === 'presupuesto') {
        docTitle = 'Presupuesto';
        prep = 'el';
        docLower = 'presupuesto';
      } else if (docType === 'factura') {
        docTitle = 'Factura';
        prep = 'la';
        docLower = 'factura';
      } else if (docType === 'recordatorio') {
        docTitle = 'Recordatorio';
        prep = 'el';
        docLower = 'recordatorio';
      }

      const msg = `¡Hola! Estimado/a *${name}*,

Adjunto a este mensaje le enviamos ${prep} *${docTitle}* que ha solicitado para su debida revisión y aprobación.


Puede visualizar y descargar ${prep} ${docLower} original en PDF de forma segura presionando el siguiente enlace:
🔗 ${pdfData.url}


Quedamos a su entera disposición ante cualquier consulta para iniciar con el trabajo. ¡Que tenga un excelente día!`;

      setSuggestedMessage(msg);
    } else {
      setSuggestedMessage('');
    }
  }, [clientName, docType, pdfData?.url]);

  // Fetch status and history on initial load
  useEffect(() => {
    fetchAgentStatus();
    fetchHistory();
  }, []);

  const fetchAgentStatus = async () => {
    try {
      const res = await fetch('/api/status');
      if (res.ok) {
        const data = await res.json();
        setAgentStatus(data);
      }
    } catch (err) {
      console.error('Error fetching agent status:', err);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/history');
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('Error fetching history:', err);
    }
  };

  // Trigger Gemini API Analysis on the server
  const triggerAnalysis = async (pdfId: string, docType: DocType, cName: string, cPhone: string, downloadUrl: string) => {
    setIsAnalyzing(true);
    setSuggestedMessage('');
    setAgentThoughts('');

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pdfId,
          docType,
          clientName: cName,
          clientPhone: cPhone,
          downloadUrl,
        }),
      });

      if (!res.ok) {
        throw new Error('Error al analizar el documento.');
      }

      const result = await res.json();
      setAgentThoughts(result.agentThoughts);
      setSuggestedMessage(result.suggestedMessage);
      
      // Update fields if extracted
      if (result.extractedData?.clientName && !cName) {
        setClientName(result.extractedData.clientName);
      }
      if (result.extractedData?.clientPhone && !cPhone) {
        setClientPhone(result.extractedData.clientPhone);
      }
    } catch (err: any) {
      console.error(err);
      setAgentThoughts(`[ERROR] Inconveniente al comunicar con el cerebro de IA. Generando respuesta estándar local.`);
      setSuggestedMessage(`Hola, te envío tu documento adjunto: ${downloadUrl}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUploadSuccess = (data: PDFDocumentData, selectedType: DocType) => {
    setPdfData(data);
    setDocType(selectedType);
    setIsGenerating(false);
    
    // Read metadata if present
    const name = data.metadata?.clientName || '';
    const phone = data.metadata?.clientPhone || '';
    setClientName(name);
    setClientPhone(phone);
  };

  const handleGenerationSuccess = (data: PDFDocumentData, selectedType: DocType) => {
    setPdfData(data);
    setDocType(selectedType);
    setIsGenerating(false);

    // Set fields from generated data
    const metadata = data.metadata;
    const name = metadata?.clientName || '';
    const phone = metadata?.clientPhone || '';
    setClientName(name);
    setClientPhone(phone);
  };

  // Finalize dispatch, save to history, and clear workspace
  const handleFinalize = async () => {
    if (!pdfData) return;

    setGlobalLoading(true);
    try {
      const docType = pdfData.fileName.startsWith('presupuesto')
        ? 'presupuesto'
        : pdfData.fileName.startsWith('recordatorio')
        ? 'recordatorio'
        : 'factura';

      // Save to server-side history
      const res = await fetch('/api/history', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          docType,
          clientName: clientName || pdfData.metadata?.clientName || 'Cliente General',
          clientPhone: clientPhone || pdfData.metadata?.clientPhone || '',
          amount: pdfData.metadata?.amount || 0,
          docNumber: pdfData.metadata?.docNumber || '001',
          messageText: suggestedMessage,
          pdfUrl: pdfData.url,
          agentThoughts,
          pdfId: pdfData.id,
        }),
      });

      if (!res.ok) {
        throw new Error('No se pudo archivar en el historial.');
      }

      // Refresh local history list
      await fetchHistory();

      // Show temporary notification
      setSuccessNotification('¡Envío archivado con éxito! Los campos se han limpiado.');
      setTimeout(() => setSuccessNotification(null), 4000);

      // CLEAR THE WORKSPACE (Satisfying: "al finalizar se limpie los espacios donde se cargan")
      setPdfData(null);
      setClientName('');
      setClientPhone('');
      setSuggestedMessage('');
      setAgentThoughts('');
    } catch (err) {
      console.error(err);
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      const res = await fetch('/api/history/clear', { method: 'POST' });
      if (res.ok) {
        setHistory([]);
      }
    } catch (err) {
      console.error('Error clearing history:', err);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-blue-100 selection:text-blue-800">
      {/* Upper Accent Decor */}
      <div className="h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-500 w-full"></div>

      {/* Header Area */}
      <header className="bg-white border-b border-slate-200/80 py-4 px-6 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          
          {/* Logo Title */}
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-600 text-white rounded-2xl shadow-md shadow-emerald-500/20">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                Envío de PDF por WhatsApp <span className="text-[10px] font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200">v1.0</span>
              </h1>
              <p className="text-[11px] text-slate-500 font-medium">Asistente de Envío de Presupuestos, Facturas y Recordatorios de Cobro</p>
            </div>
          </div>

          {/* System status */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 text-emerald-800 text-[10px] font-medium">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Plataforma de Envío Activa</span>
            </div>
          </div>

        </div>
      </header>

      {/* Notification Banner */}
      <AnimatePresence>
        {successNotification && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-emerald-500 text-white text-xs font-bold py-3 px-6 text-center shadow-md flex items-center justify-center gap-2"
          >
            <ShieldCheck className="h-4 w-4 animate-bounce" />
            {successNotification}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Workspace Centered Layout */}
      <main className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
        
        <div className="space-y-6 flex flex-col">
          
          {/* Control Panel Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-md p-5 space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-xs font-bold text-slate-800">Cargar Documento Comercial</h2>
              <p className="text-[10px] text-slate-400">Sube tu archivo PDF de presupuesto, factura o recordatorio para preparar el envío de WhatsApp</p>
            </div>

            {/* Upload form */}
            <div>
              <DocumentUpload
                onUploadSuccess={handleUploadSuccess}
                isLoading={isAnalyzing || isGenerating}
                setIsLoading={setIsAnalyzing}
                hasDocument={!!pdfData}
                docType={docType}
                setDocType={setDocType}
              />
            </div>

            {/* Optional Field Information sync */}
            {pdfData && (
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                  Datos del Destinatario (Alineación Rápida)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Nombre del Cliente:</label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Cargando del PDF..."
                      className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-700 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-blue-500 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">WhatsApp del Cliente:</label>
                    <input
                      type="tel"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="Ej: 34600123456"
                      className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 text-slate-700 bg-slate-50/50 hover:bg-slate-50 focus:bg-white focus:border-blue-500 focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* AI Console Area */}
          <AgentConsole
            agentThoughts={agentThoughts}
            suggestedMessage={suggestedMessage}
            clientPhone={clientPhone}
            clientName={clientName}
            pdfUrl={pdfData?.url || ''}
            onUpdateMessage={setSuggestedMessage}
            onFinalize={handleFinalize}
            isAnalyzing={isAnalyzing}
            hasDocument={!!pdfData}
          />

        </div>

        {/* BOTTOM AREA: Send History log list */}
        <SendHistory
          history={history}
          onClearHistory={handleClearHistory}
          isLoading={globalLoading}
        />

      </main>

      {/* Footer copyright */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-400 font-medium">
        <p className="flex items-center justify-center gap-1">
          Hecho por el Agente de Cobros IA con <Heart className="h-3.5 w-3.5 text-red-500 fill-red-500 animate-pulse" /> • {new Date().getFullYear()}
        </p>
      </footer>
    </div>
  );
}
