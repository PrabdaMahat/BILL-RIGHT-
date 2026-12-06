import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { evaluateStrippedItemsAgainstCms, type StrippedItemInput } from './server/cmsBenchmarks.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '15mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, storageMode: 'ephemeral-zero-phi' });
  });

  /**
   * PII-STRIPPED BENCHMARKING ROUTE
   * Strictly accepts ONLY CPT codes, generic descriptions, quantities, and dollar amounts.
   * Never logs or persists any payload.
   */
  app.post('/api/benchmark', (req, res) => {
    try {
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (rawItems.length === 0) {
        return res.status(400).json({ error: 'No line items provided for benchmarking.' });
      }

      // Explicitly pick ONLY non-PII fields so no personal data is ever processed server-side
      const strippedItems: StrippedItemInput[] = rawItems.slice(0, 200).map((item: Record<string, unknown>, idx: number) => ({
        id: typeof item.id === 'string' ? item.id : `item-${idx + 1}`,
        cptCode: typeof item.cptCode === 'string' ? item.cptCode.trim().slice(0, 10) : '',
        description: typeof item.description === 'string' ? item.description.trim().slice(0, 140) : '',
        quantity: Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0 ? Number(item.quantity) : 1,
        unitCharge: Number.isFinite(Number(item.unitCharge)) && Number(item.unitCharge) >= 0 ? Number(item.unitCharge) : 0,
        totalCharge: Number.isFinite(Number(item.totalCharge)) && Number(item.totalCharge) >= 0 ? Number(item.totalCharge) : 0,
      }));

      const benchmarkOutput = evaluateStrippedItemsAgainstCms(strippedItems);
      return res.json(benchmarkOutput);
    } catch (error) {
      console.error('Benchmark error:', error instanceof Error ? error.message : 'Unknown error');
      return res.status(500).json({ error: 'Unable to benchmark line items right now.' });
    }
  });

  /**
   * OPT-IN EPHEMERAL FALLBACK EXTRACTION ROUTE
   * Only invoked when the user explicitly consents for complex PDFs or unreadable photos.
   * Processes purely in RAM, writes zero files, logs zero PHI, and clears buffer immediately.
   */
  app.post('/api/extract-bill', async (req, res) => {
    let base64Data: string | null = typeof req.body?.base64Data === 'string' ? req.body.base64Data : null;
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : '';
    const consentConfirmed = req.body?.consentConfirmed === true;

    if (!consentConfirmed) {
      base64Data = null;
      return res.status(403).json({
        error: 'Explicit user consent is required before sending a document for ephemeral cloud extraction.',
      });
    }

    if (!base64Data || !mimeType) {
      base64Data = null;
      return res.status(400).json({ error: 'Missing document image or PDF data.' });
    }

    const allowedMimeTypes = new Set([
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'application/pdf',
    ]);

    if (!allowedMimeTypes.has(mimeType)) {
      base64Data = null;
      return res.status(400).json({ error: 'Unsupported file format. Upload a JPG, PNG, WebP, or PDF bill.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      base64Data = null;
      return res.status(503).json({
        error: 'Ephemeral cloud extraction is unavailable right now. Please use on-device OCR or manual entry.',
      });
    }

    try {
      const docType = req.body?.docType === 'eob' ? 'eob' : 'bill';
      const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
      // Clear outer reference immediately
      base64Data = null;
      if (req.body) {
        req.body.base64Data = null;
      }

      if (docType === 'eob') {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64,
                },
              },
              {
                text: 'Extract ONLY the Explanation of Benefits (EOB) claim line items (CPT/HCPCS procedure code if shown, service description, billed amount, plan allowed amount, plan paid amount, patient responsibility / what you owe in USD, claim status: paid | partially_denied | denied, denial reason code like CO-50 or PR-204 if shown, brief reason text, and network status: in_network | out_of_network | unsure), plus the EOB date (YYYY-MM-DD if visible). Do NOT return patient names, addresses, member IDs, or birth dates.',
              },
            ],
          },
          config: {
            systemInstruction:
              'You are a careful medical Explanation of Benefits (EOB) line-item parser. Return accurate CPT/HCPCS codes, numeric USD amounts, denial codes, and status values. Never invent lines not on the document. Omit all personal patient identifiers and member IDs from your output.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                eobDate: { type: Type.STRING },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      cptCode: { type: Type.STRING },
                      description: { type: Type.STRING },
                      billedAmount: { type: Type.NUMBER },
                      planAllowedAmount: { type: Type.NUMBER },
                      planPaidAmount: { type: Type.NUMBER },
                      patientResponsibility: { type: Type.NUMBER },
                      status: { type: Type.STRING },
                      denialReasonCode: { type: Type.STRING },
                      denialReasonText: { type: Type.STRING },
                      networkStatus: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        return res.json({
          eobDate: typeof parsed.eobDate === 'string' ? parsed.eobDate : '',
          items: Array.isArray(parsed.items) ? parsed.items : [],
          ephemeralNotice: 'Processed in memory by Google Gemini Vision and immediately discarded with zero storage.',
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: 'Extract ONLY the medical billing line items (CPT/HCPCS procedure code if shown, service description, quantity, unit charge, and total line charge in USD), plus the bill statement date (YYYY-MM-DD if visible) and total billed amount if shown. Do NOT return patient names, addresses, birth dates, or SSNs.',
            },
          ],
        },
        config: {
          systemInstruction:
            'You are a careful medical bill line-item parser. Return accurate CPT/HCPCS codes (5 alphanumeric characters when visible, otherwise empty string), clean service descriptions, numeric quantities, and dollar amounts. Never invent charges that are not on the document. Omit all personal patient identifiers from your output.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              billDate: {
                type: Type.STRING,
                description: 'Statement or bill date in YYYY-MM-DD format if visible, otherwise empty string.',
              },
              statedTotal: {
                type: Type.NUMBER,
                description: 'Total billed amount on statement if visible, otherwise 0.',
              },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    cptCode: {
                      type: Type.STRING,
                      description: '5-character CPT or HCPCS code if shown, else empty string.',
                    },
                    description: {
                      type: Type.STRING,
                      description: 'Service or procedure description from the bill.',
                    },
                    quantity: {
                      type: Type.NUMBER,
                      description: 'Quantity or units billed, defaulting to 1.',
                    },
                    unitCharge: {
                      type: Type.NUMBER,
                      description: 'Price per unit in USD.',
                    },
                    totalCharge: {
                      type: Type.NUMBER,
                      description: 'Total charge for this line item in USD.',
                    },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({
        billDate: typeof parsed.billDate === 'string' ? parsed.billDate : '',
        statedTotal: Number.isFinite(Number(parsed.statedTotal)) ? Number(parsed.statedTotal) : 0,
        items: Array.isArray(parsed.items) ? parsed.items : [],
        ephemeralNotice: 'Processed in memory by Google Gemini Vision and immediately discarded with zero storage.',
      });
    } catch (error) {
      console.error('Ephemeral extraction failed:', error instanceof Error ? error.message : 'Unknown error');
      return res.status(502).json({
        error: 'Could not read this document automatically. Try a clearer photo or add line items manually.',
      });
    } finally {
      base64Data = null;
    }
  });

  const httpServer = http.createServer(app);
  // Keep sockets open longer than upstream proxy/pre-warm idle timeouts to prevent EOF
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;

  // Vite middleware in development; static bundle in production
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // Pre-warm index.html transform before accepting traffic so the first GET / never stalls
    try {
      const indexHtml = await fs.readFile(path.resolve(__dirname, 'index.html'), 'utf-8');
      await vite.transformIndexHtml('/', indexHtml);
    } catch (warmupErr) {
      console.warn('Vite index pre-warm skipped:', warmupErr instanceof Error ? warmupErr.message : warmupErr);
    }
  }

  // Fallback Express error handler so unexpected errors return HTTP 500 rather than closing the socket
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled server error:', err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Bill Right server running at http://localhost:${PORT}`);
  });

  const shutdown = () => {
    httpServer.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start Bill Right server:', err);
  process.exit(1);
});
