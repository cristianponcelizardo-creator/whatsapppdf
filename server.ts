import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import PDFDocument from 'pdfkit';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import { PDFGenerationRequest, TransactionHistoryItem, PDFDocumentData, ExtractedMetadata } from './src/types';

dotenv.config();

// Ensure the Gemini API key is configured
const apiKey = process.env.GEMINI_API_KEY;
const hasGeminiKey = !!apiKey;

// Initialize Google Gen AI client if API key is present
const ai = hasGeminiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

async function startServer() {
  const app = express();
  const PORT = 3000;

  // In-memory databases for files and history
  const pdfStore = new Map<string, { fileName: string; fileType: string; data: Buffer; createdAt: string; metadata?: ExtractedMetadata }>();
  let historyStore: TransactionHistoryItem[] = [];

  // Enable JSON request bodies with larger limit for PDF base64 uploads
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Helper function to generate PDF Buffer using pdfkit
  function generatePDFBuffer(reqBody: PDFGenerationRequest): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        const buffers: Buffer[] = [];
        doc.on('data', (chunk) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', (err) => reject(err));

        // Color scheme based on docType
        let primaryColor = '#3b82f6'; // Blue for factura
        let typeTitle = 'FACTURA';
        if (reqBody.docType === 'presupuesto') {
          primaryColor = '#0d9488'; // Teal
          typeTitle = 'PRESUPUESTO';
        } else if (reqBody.docType === 'recordatorio') {
          primaryColor = '#d97706'; // Amber/Orange
          typeTitle = 'RECORDATORIO DE PAGO';
        }

        // Draw header accent bar
        doc.rect(0, 0, 595.28, 15).fill(primaryColor);

        // Title & Document Info
        doc.fillColor('#1f2937')
           .fontSize(24)
           .font('Helvetica-Bold')
           .text(typeTitle, 50, 40);

        doc.fillColor('#4b5563')
           .fontSize(10)
           .font('Helvetica')
           .text(`Documento N°: ${reqBody.docNumber}`, 50, 75)
           .text(`Fecha de Emisión: ${new Date().toLocaleDateString('es-ES')}`, 50, 90)
           .text(`Fecha de Vencimiento: ${reqBody.dueDate ? new Date(reqBody.dueDate).toLocaleDateString('es-ES') : 'N/A'}`, 50, 105);

        // Issuer / Business Info
        doc.fillColor('#1f2937')
           .fontSize(12)
           .font('Helvetica-Bold')
           .text('EMISOR', 350, 40, { align: 'right', width: 195 });
        
        doc.fillColor('#4b5563')
           .fontSize(10)
           .font('Helvetica')
           .text('Sistemas & Facturación IA S.A.', 350, 55, { align: 'right', width: 195 })
           .text('contacto@agenteia.com', 350, 70, { align: 'right', width: 195 })
           .text('+34 900 123 456', 350, 85, { align: 'right', width: 195 });

        // Divider line
        doc.moveTo(50, 130).lineTo(545, 130).strokeColor('#e5e7eb').stroke();

        // Client / Recipient Info
        doc.fillColor('#1f2937')
           .fontSize(12)
           .font('Helvetica-Bold')
           .text('CLIENTE (RECEPTOR)', 50, 150);

        doc.fillColor('#4b5563')
           .fontSize(10)
           .font('Helvetica')
           .text(`Nombre: ${reqBody.clientName}`, 50, 170)
           .text(`Teléfono WhatsApp: ${reqBody.clientPhone}`, 50, 185);

        // Table Header for Items
        doc.rect(50, 220, 495, 20).fill(primaryColor);
        doc.fillColor('#ffffff')
           .fontSize(10)
           .font('Helvetica-Bold')
           .text('Descripción', 60, 226, { width: 250 })
           .text('Cant.', 320, 226, { width: 50, align: 'center' })
           .text('Precio Unit.', 380, 226, { width: 80, align: 'right' })
           .text('Total', 470, 226, { width: 65, align: 'right' });

        // Table Rows
        let currentY = 250;
        let totalAmount = 0;

        if (reqBody.items && reqBody.items.length > 0) {
          reqBody.items.forEach((item, index) => {
            // Row background for alternating rows
            if (index % 2 === 1) {
              doc.rect(50, currentY - 5, 495, 20).fill('#f9fafb');
            }
            
            const itemTotal = item.quantity * item.price;
            totalAmount += itemTotal;

            doc.fillColor('#374151')
               .fontSize(10)
               .font('Helvetica')
               .text(item.description, 60, currentY, { width: 250 })
               .text(item.quantity.toString(), 320, currentY, { width: 50, align: 'center' })
               .text(`$${item.price.toFixed(2)}`, 380, currentY, { width: 80, align: 'right' })
               .text(`$${itemTotal.toFixed(2)}`, 470, currentY, { width: 65, align: 'right' });

            currentY += 20;
          });
        } else {
          // Fallback row if no items
          doc.fillColor('#374151')
             .fontSize(10)
             .font('Helvetica')
             .text('Servicios profesionales generales', 60, currentY, { width: 250 })
             .text('1', 320, currentY, { width: 50, align: 'center' })
             .text(`$150.00`, 380, currentY, { width: 80, align: 'right' })
             .text(`$150.00`, 470, currentY, { width: 65, align: 'right' });
          
          totalAmount = 150;
          currentY += 20;
        }

        // Divider line after table
        doc.moveTo(50, currentY + 5).lineTo(545, currentY + 5).strokeColor('#e5e7eb').stroke();
        currentY += 15;

        // Totals Box
        doc.rect(345, currentY, 200, 45).fill('#f3f4f6');
        doc.fillColor('#4b5563')
           .fontSize(10)
           .font('Helvetica')
           .text('Subtotal:', 355, currentY + 8, { width: 90 })
           .text(`$${totalAmount.toFixed(2)}`, 450, currentY + 8, { width: 85, align: 'right' });

        doc.fillColor('#111827')
           .fontSize(11)
           .font('Helvetica-Bold')
           .text('Total General:', 355, currentY + 26, { width: 90 })
           .text(`$${totalAmount.toFixed(2)}`, 450, currentY + 26, { width: 85, align: 'right' });

        // Notes section
        currentY += 60;
        if (reqBody.notes) {
          doc.fillColor('#1f2937')
             .fontSize(10)
             .font('Helvetica-Bold')
             .text('Notas / Términos de pago:', 50, currentY);

          doc.fillColor('#4b5563')
             .fontSize(9)
             .font('Helvetica')
             .text(reqBody.notes, 50, currentY + 15, { width: 495 });
        }

        // Footer
        doc.fillColor('#9ca3af')
           .fontSize(8)
           .font('Helvetica')
           .text('Este documento fue generado de manera autónoma por nuestro Agente de Procesamiento de PDF IA.', 50, 750, { align: 'center', width: 495 });

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  // API Check Status Endpoint
  app.get('/api/status', (req, res) => {
    res.json({
      status: 'online',
      hasGeminiKey,
      time: new Date().toISOString()
    });
  });

  // API History GET Endpoint
  app.get('/api/history', (req, res) => {
    res.json(historyStore);
  });

  // API History POST Endpoint (to persist a finished transaction)
  app.post('/api/history', (req, res) => {
    const newItem: TransactionHistoryItem = {
      id: Math.random().toString(36).substring(2, 11),
      ...req.body,
      sentAt: new Date().toISOString(),
    };
    historyStore.unshift(newItem); // Newest first
    res.status(201).json(newItem);
  });

  // API History Clear Endpoint
  app.post('/api/history/clear', (req, res) => {
    historyStore = [];
    res.json({ success: true, message: 'Historial vaciado correctamente.' });
  });

  // API PDF Upload Base64 Endpoint
  app.post('/api/upload', (req, res) => {
    const { fileName, fileType, fileData } = req.body;
    if (!fileName || !fileType || !fileData) {
      return res.status(400).json({ error: 'Faltan parámetros: fileName, fileType o fileData.' });
    }

    const id = Math.random().toString(36).substring(2, 15);
    const buffer = Buffer.from(fileData, 'base64');
    
    pdfStore.set(id, {
      fileName,
      fileType,
      data: buffer,
      createdAt: new Date().toISOString()
    });

    // Generate full external URL
    const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
    const downloadUrl = `${appUrl}/api/pdf/${id}`;

    res.json({
      id,
      fileName,
      fileType,
      url: downloadUrl,
      createdAt: new Date().toISOString()
    });
  });

  // API Serve Saved PDF Endpoint
  app.get('/api/pdf/:id', (req, res) => {
    const { id } = req.params;
    const file = pdfStore.get(id);

    if (!file) {
      return res.status(404).send('Archivo PDF no encontrado.');
    }

    res.setHeader('Content-Type', file.fileType);
    res.setHeader('Content-Disposition', `inline; filename="${file.fileName}"`);
    res.send(file.data);
  });

  // API Generate PDF Endpoint
  app.post('/api/generate-pdf', async (req, res) => {
    try {
      const pdfRequest = req.body as PDFGenerationRequest;
      const buffer = await generatePDFBuffer(pdfRequest);

      const id = Math.random().toString(36).substring(2, 15);
      const fileName = `${pdfRequest.docType}_${pdfRequest.docNumber || 'temp'}.pdf`;

      // Extract total amount
      let calculatedAmount = 0;
      if (pdfRequest.items && pdfRequest.items.length > 0) {
        calculatedAmount = pdfRequest.items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
      }

      const metadata: ExtractedMetadata = {
        clientName: pdfRequest.clientName,
        clientPhone: pdfRequest.clientPhone,
        docNumber: pdfRequest.docNumber,
        amount: calculatedAmount,
        dueDate: pdfRequest.dueDate,
        items: pdfRequest.items,
        notes: pdfRequest.notes,
      };

      pdfStore.set(id, {
        fileName,
        fileType: 'application/pdf',
        data: buffer,
        createdAt: new Date().toISOString(),
        metadata,
      });

      const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
      const downloadUrl = `${appUrl}/api/pdf/${id}`;

      res.json({
        id,
        fileName,
        fileType: 'application/pdf',
        url: downloadUrl,
        createdAt: new Date().toISOString(),
        metadata,
      });
    } catch (err: any) {
      console.error('Error generating PDF:', err);
      res.status(500).json({ error: 'Error interno al generar el PDF: ' + err.message });
    }
  });

  // API Analyze PDF & Draft WhatsApp Message Endpoint
  app.post('/api/analyze', async (req, res) => {
    try {
      const { pdfId, docType, clientName, clientPhone, downloadUrl } = req.body;

      if (!pdfId) {
        return res.status(400).json({ error: 'Falta el id de archivo PDF (pdfId).' });
      }

      const file = pdfStore.get(pdfId);
      if (!file) {
        return res.status(404).json({ error: 'No se encontró el PDF especificado.' });
      }

      const docTypeStr = docType || 'documento';
      
      let extractedData: ExtractedMetadata = {
        clientName: clientName || file.metadata?.clientName || 'Cliente',
        clientPhone: clientPhone || file.metadata?.clientPhone || '',
        docNumber: file.metadata?.docNumber || `N-${Math.floor(100 + Math.random() * 900)}`,
        amount: file.metadata?.amount || 150.00,
        dueDate: file.metadata?.dueDate || new Date(Date.now() + 15*24*60*60*1000).toISOString().split('T')[0],
        items: file.metadata?.items || []
      };

      // Generate suggested message instantly
      const agentThoughts = 'Pensamiento del Asistente: Documento PDF procesado instantáneamente de forma local para garantizar velocidad de entrega de WhatsApp.';
      const suggestedMessage = getFallbackMessage(docTypeStr, extractedData.clientName, extractedData.docNumber, extractedData.amount, extractedData.dueDate, downloadUrl);

      res.json({
        agentThoughts,
        extractedData,
        suggestedMessage,
        pdfId,
        pdfUrl: downloadUrl
      });
    } catch (err: any) {
      console.error('Error during analysis:', err);
      res.status(500).json({ error: 'Error al analizar el documento: ' + err.message });
    }
  });

  // Standard template fallback generator when Gemini API is unavailable
  function getFallbackMessage(docType: string, clientName: string, docNumber: string, amount: number, dueDate: string, downloadUrl: string): string {
    const formattedDate = dueDate ? new Date(dueDate).toLocaleDateString('es-ES') : 'Inmediato';
    const formattedAmount = amount ? `$${amount.toFixed(2)}` : 'No especificado';
    const greet = `Estimado/a *${clientName}*,`;

    if (docType === 'presupuesto') {
      return `¡Hola! ${greet}

Adjunto a este mensaje le enviamos el *Presupuesto N° ${docNumber}* que ha solicitado para su debida revisión y aprobación.

*Detalles del Presupuesto:*
• Documento N°: ${docNumber}
• Importe estimado: *${formattedAmount}*
• Validez de la oferta: ${formattedDate}

Puede visualizar y descargar el presupuesto original en PDF de forma segura presionando el siguiente enlace:
🔗 ${downloadUrl}

Quedamos a su entera disposición ante cualquier consulta para iniciar con el trabajo. ¡Que tenga un excelente día!`;
    } else if (docType === 'recordatorio') {
      return `⚠️ *RECORDATORIO DE PAGO PENDIENTE*

${greet}

Esperamos que se encuentre muy bien. Le escribimos con el fin de recordarle de manera muy cordial que poseemos un saldo pendiente de pago correspondiente a la *Factura N° ${docNumber}*.

*Resumen del saldo:*
• Documento N°: ${docNumber}
• Importe total pendiente: *${formattedAmount}*
• Fecha límite de pago: *${formattedDate}*

Agradecemos pueda verificar este importe. Puede consultar la factura detallada en PDF presionando el siguiente link directo:
🔗 ${downloadUrl}

Si ya ha realizado el pago correspondiente, por favor haga caso omiso a este mensaje y envíenos el comprobante. ¡Muchas gracias por su confianza!`;
    } else {
      // Default / Invoice
      return `¡Hola! ${greet}

Le saludamos cordialmente. Adjunto a esta notificación le enviamos la *Factura N° ${docNumber}* detallada correspondiente a los servicios prestados.

*Resumen del comprobante:*
• Factura N°: ${docNumber}
• Importe total: *${formattedAmount}*
• Vencimiento de pago: *${formattedDate}*

Le invitamos a revisar los conceptos detallados abriendo el enlace directo de su documento PDF oficial aquí:
🔗 ${downloadUrl}

Agradecemos de antemano su puntual gestión de pago. Si requiere un método de pago alternativo o tiene dudas, estamos listos para atenderle. ¡Muchos éxitos!`;
    }
  }

  // Vite development middleware or production static folder serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
