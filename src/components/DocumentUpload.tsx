import React, { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { PDFDocumentData, DocType } from '../types';

interface DocumentUploadProps {
  onUploadSuccess: (data: PDFDocumentData, docType: DocType) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  hasDocument: boolean;
  docType: DocType;
  setDocType: (type: DocType) => void;
}

export default function DocumentUpload({
  onUploadSuccess,
  isLoading,
  setIsLoading,
  hasDocument,
  docType,
  setDocType,
}: DocumentUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clear file selection when document is cleared from workspace
  React.useEffect(() => {
    if (!hasDocument) {
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [hasDocument]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processFile = async (file: File) => {
    if (file.type !== 'application/pdf') {
      setError('El archivo seleccionado debe ser un documento PDF (.pdf)');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('El archivo supera el límite permitido de 10 MB.');
      return;
    }

    setError(null);
    setIsLoading(true);
    setSelectedFile({ name: file.name, size: file.size });

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = (reader.result as string).split(',')[1];
        
        const response = await fetch('/api/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fileName: file.name,
            fileType: file.type,
            fileData: base64Data,
          }),
        });

        if (!response.ok) {
          throw new Error('No se pudo subir el archivo PDF al servidor.');
        }

        const data: PDFDocumentData = await response.json();
        setIsLoading(false);
        onUploadSuccess(data, docType);
      };
      reader.onerror = () => {
        throw new Error('Error al leer el archivo local.');
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error al procesar el archivo PDF.');
      setIsLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = 2;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-4">
      {/* Selector de Tipo de Documento */}
      <div>
        <label className="block text-sm font-semibold text-slate-700 mb-2">
          1. Tipo de documento que vas a subir:
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(['presupuesto', 'factura', 'recordatorio'] as DocType[]).map((type) => (
            <button
              key={type}
              type="button"
              disabled={isLoading}
              onClick={() => setDocType(type)}
              className={`py-2 px-3 rounded-lg text-xs font-semibold capitalize border transition-all ${
                docType === type
                  ? 'bg-blue-50 border-blue-500 text-blue-700 shadow-xs'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {type === 'presupuesto' ? '📄 Presupuesto' : type === 'factura' ? '🧾 Factura' : '⏰ Recordatorio'}
            </button>
          ))}
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={onButtonClick}
        className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
          dragActive
            ? 'border-blue-500 bg-blue-50/50 scale-[0.99]'
            : 'border-slate-300 hover:border-slate-400 bg-slate-50/30 hover:bg-slate-50'
        } ${isLoading ? 'pointer-events-none opacity-60' : ''}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="application/pdf"
          onChange={handleChange}
          disabled={isLoading}
        />

        <div className="flex flex-col items-center justify-center space-y-3">
          {isLoading ? (
            <div className="p-3 bg-blue-50 rounded-full text-blue-600 animate-spin">
              <Loader2 className="h-8 w-8" />
            </div>
          ) : selectedFile ? (
            <div className="p-3 bg-green-50 rounded-full text-green-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
          ) : (
            <div className="p-3 bg-slate-100 rounded-full text-slate-500">
              <Upload className="h-8 w-8" />
            </div>
          )}

          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-800">
              {isLoading
                ? 'Subiendo y procesando PDF...'
                : selectedFile
                ? '¡Archivo cargado correctamente!'
                : 'Arrastra tu PDF aquí o haz clic para buscar'}
            </p>
            <p className="text-xs text-slate-500">
              {selectedFile
                ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                : 'Solo se admiten archivos PDF de hasta 10 MB'}
            </p>
          </div>
        </div>
      </div>

      {/* Mensajes de Error */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-xs font-medium border border-red-100">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
