import React, { useState, useEffect } from 'react';
import { Send, Copy, Sparkles, Terminal, Check, Smartphone, QrCode, FileText, CheckCircle2, User, Phone, ExternalLink } from 'lucide-react';
import QRCode from 'qrcode';

interface AgentConsoleProps {
  agentThoughts: string;
  suggestedMessage: string;
  clientPhone: string;
  clientName: string;
  pdfUrl: string;
  onUpdateMessage: (text: string) => void;
  onFinalize: () => void;
  isAnalyzing: boolean;
  hasDocument: boolean;
}

export default function AgentConsole({
  agentThoughts,
  suggestedMessage,
  clientPhone,
  clientName,
  pdfUrl,
  onUpdateMessage,
  onFinalize,
  isAnalyzing,
  hasDocument,
}: AgentConsoleProps) {
  const [copied, setCopied] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [showQr, setShowQr] = useState(false);
  const [dispatchMode, setDispatchMode] = useState<'app' | 'web'>(() => {
    try {
      return (localStorage.getItem('whatsapp_dispatch_mode') as 'app' | 'web') || 'app';
    } catch {
      return 'app';
    }
  });

  const handleDispatchModeChange = (mode: 'app' | 'web') => {
    setDispatchMode(mode);
    try {
      localStorage.setItem('whatsapp_dispatch_mode', mode);
    } catch (e) {
      console.warn('Storage unavailable:', e);
    }
  };

  // Parse phone number to contain numbers only
  const sanitizedPhone = clientPhone.replace(/\D/g, '');

  // Formulate the WhatsApp link
  const encodedText = encodeURIComponent(suggestedMessage);
  const whatsappUrl = `https://api.whatsapp.com/send?phone=${sanitizedPhone}&text=${encodedText}`;

  // Generate QR Code when suggestedMessage or clientPhone changes
  useEffect(() => {
    if (suggestedMessage && sanitizedPhone) {
      QRCode.toDataURL(whatsappUrl, { margin: 2, width: 200 })
        .then((url) => {
          setQrCodeUrl(url);
        })
        .catch((err) => {
          console.error('Error generating QR code:', err);
        });
    } else {
      setQrCodeUrl('');
    }
  }, [suggestedMessage, sanitizedPhone, whatsappUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(suggestedMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Error copying text to clipboard:', err);
    }
  };

  const handleSendClick = () => {
    const finalUrl = dispatchMode === 'app'
      ? `whatsapp://send?phone=${sanitizedPhone}&text=${encodedText}`
      : `https://web.whatsapp.com/send?phone=${sanitizedPhone}&text=${encodedText}`;

    if (dispatchMode === 'app') {
      window.location.href = finalUrl;
    } else {
      window.open(finalUrl, 'whatsapp_window');
    }

    // Automatically trigger finalize to clear fields & save to history
    setTimeout(() => {
      onFinalize();
    }, 500);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-md p-5 space-y-5 flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
            <Send className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-800">Consola de Envío WhatsApp</h3>
            <p className="text-[10px] text-slate-500 font-medium">Prepara y despacha el archivo adjunto</p>
          </div>
        </div>

        {/* Status indicator */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-100 border border-slate-200/40">
          <span className={`h-2 w-2 rounded-full ${isAnalyzing ? 'bg-amber-500 animate-ping' : hasDocument ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
          <span className="text-[9px] font-bold text-slate-600 uppercase">
            {isAnalyzing ? 'Generando' : hasDocument ? 'Listo para enviar' : 'Esperando PDF'}
          </span>
        </div>
      </div>

      {/* Real-time PDF & Destination details */}
      <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl space-y-2.5">
        <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Estado de la Preparación</h4>
        
        {!hasDocument ? (
          <div className="text-center py-2">
            <p className="text-xs font-medium text-slate-500">Ningún archivo cargado actualmente.</p>
            <p className="text-[10px] text-slate-400">Por favor, sube un PDF o créalo en el panel superior.</p>
          </div>
        ) : (
          <div className="space-y-2 text-xs">
            {/* Destinatario */}
            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5 font-medium">
                <User className="h-3.5 w-3.5 text-slate-400" /> Cliente:
              </span>
              <span className="font-bold text-slate-800">{clientName || 'Cliente General'}</span>
            </div>

            {/* Teléfono */}
            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5 font-medium">
                <Phone className="h-3.5 w-3.5 text-slate-400" /> Teléfono WhatsApp:
              </span>
              <span className={`font-mono font-bold ${clientPhone ? 'text-slate-800' : 'text-amber-600'}`}>
                {clientPhone ? clientPhone : '⚠️ Falta ingresar teléfono'}
              </span>
            </div>

            {/* Enlace PDF */}
            <div className="flex items-center justify-between border-t border-slate-200/50 pt-2">
              <span className="text-slate-500 flex items-center gap-1.5 font-medium">
                <FileText className="h-3.5 w-3.5 text-slate-400" /> Documento PDF:
              </span>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-0.5"
              >
                Ver PDF <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Draft Message (Editable) */}
      <div className="flex-1 flex flex-col space-y-1.5 min-h-[160px]">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-bold text-slate-500">
            Mensaje de WhatsApp a enviar (Editable):
          </label>
          {suggestedMessage && (
            <button
              onClick={handleCopy}
              className="text-[10px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-green-600" /> <span className="text-green-600">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copiar borrador
                </>
              )}
            </button>
          )}
        </div>
        <textarea
          disabled={!hasDocument || isAnalyzing}
          value={suggestedMessage}
          onChange={(e) => onUpdateMessage(e.target.value)}
          placeholder="El mensaje listo para enviar aparecerá aquí una vez que subas o generes un PDF..."
          className="w-full flex-1 text-xs rounded-xl border border-slate-200/90 p-3 bg-slate-50/50 hover:bg-slate-50/20 focus:bg-white text-slate-800 focus:border-blue-500 focus:outline-hidden leading-relaxed resize-none font-sans"
        />
      </div>

      {/* Action Buttons & QR Code Option */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        {/* Método de Envío Selector */}
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/50 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Método de Despacho</span>
            <span className="text-[9px] text-slate-400 font-medium">¿Cómo prefieres enviar?</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 bg-slate-200/40 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => handleDispatchModeChange('app')}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-md text-[10px] font-bold transition-all ${
                dispatchMode === 'app'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> App de WhatsApp
            </button>
            <button
              type="button"
              onClick={() => handleDispatchModeChange('web')}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-md text-[10px] font-bold transition-all ${
                dispatchMode === 'web'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ExternalLink className="h-3.5 w-3.5" /> WhatsApp Web
            </button>
          </div>
          <p className="text-[9px] text-slate-400/90 leading-snug">
            {dispatchMode === 'app'
              ? '💡 Recomendado: Abre la app de escritorio o celular directamente sin abrir nuevas pestañas en el navegador.'
              : '💡 Abre una pestaña del navegador con WhatsApp Web.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {/* Send via WhatsApp */}
          <button
            onClick={handleSendClick}
            disabled={!hasDocument || isAnalyzing || !clientPhone}
            className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
          >
            <Send className="h-4 w-4" /> Enviar por WhatsApp
          </button>

          {/* QR Code Toggle */}
          <button
            type="button"
            onClick={() => setShowQr(!showQr)}
            disabled={!hasDocument || isAnalyzing || !qrCodeUrl}
            className={`py-2.5 px-4 border rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
              showQr
                ? 'bg-blue-50 border-blue-500 text-blue-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            } disabled:opacity-50`}
          >
            <QrCode className="h-4 w-4" /> {showQr ? 'Ocultar QR' : 'Escanear QR'}
          </button>
        </div>

        {/* QR Code Container */}
        {showQr && qrCodeUrl && (
          <div className="flex flex-col items-center justify-center p-4 border border-blue-100 bg-blue-50/30 rounded-xl space-y-2 animate-fadeIn">
            <img src={qrCodeUrl} alt="WhatsApp QR Code" className="w-36 h-36 border border-slate-200 bg-white rounded-lg p-1.5 shadow-sm" />
            <div className="text-center">
              <p className="text-[10px] font-bold text-slate-700 flex items-center gap-1 justify-center">
                <Smartphone className="h-3 w-3" /> ¡Escanea con tu celular!
              </p>
              <p className="text-[9px] text-slate-500 max-w-[200px]">
                Abre la cámara de tu celular para enviar el mensaje directamente desde tu WhatsApp móvil sin abrir pestañas.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
