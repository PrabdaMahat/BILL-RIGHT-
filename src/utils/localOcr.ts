import { createWorker } from 'tesseract.js';
import { decodeLineItemLocally } from '../data/cptDictionary';
import type { EobLineItem, LineItem, StrippedLineItemPayload } from '../types/bill';

interface OcrLineCandidate {
  text: string;
  confidence: number;
}

async function recognizeImageLocally(
  imageFile: File,
  onProgress: (percent: number, statusText: string) => void,
  label: string
): Promise<{ rawText: string; averageConfidence: number; ocrLines: OcrLineCandidate[] }> {
  onProgress(8, `Starting on-device ${label} scanner (nothing leaves your device)...`);

  const worker = await createWorker('eng', 1, {
    logger: (msg) => {
      if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
        const pct = Math.min(95, Math.max(15, Math.round(15 + msg.progress * 80)));
        onProgress(pct, `Reading ${label} text locally on your device...`);
      }
    },
  });

  try {
    const result = await worker.recognize(imageFile);
    const rawText = result.data.text || '';
    const averageConfidence = Math.round(result.data.confidence || 0);

    const ocrLines: OcrLineCandidate[] = [];
    const blocks = (result.data as { blocks?: Array<{ paragraphs?: Array<{ lines?: Array<{ text?: string; confidence?: number }> }> }> }).blocks;
    if (Array.isArray(blocks)) {
      for (const block of blocks) {
        for (const para of block.paragraphs ?? []) {
          for (const line of para.lines ?? []) {
            if (line.text) {
              ocrLines.push({
                text: line.text.trim(),
                confidence: Math.round(typeof line.confidence === 'number' ? line.confidence : averageConfidence),
              });
            }
          }
        }
      }
    }

    return { rawText, averageConfidence, ocrLines };
  } finally {
    await worker.terminate();
  }
}

/**
 * Runs OCR directly in the user's browser via tesseract.js WebAssembly for a medical bill.
 * The uploaded bill image NEVER leaves the device during this step.
 */
export async function runOnDeviceImageOcr(
  imageFile: File,
  onProgress: (percent: number, statusText: string) => void
): Promise<{ rawText: string; items: LineItem[]; averageConfidence: number }> {
  const { rawText, averageConfidence, ocrLines } = await recognizeImageLocally(imageFile, onProgress, 'bill');
  onProgress(98, 'Decoding medical codes into plain English...');
  const items = parseOcrTextIntoLineItems(rawText, averageConfidence, ocrLines);
  onProgress(100, 'Complete');
  return { rawText, items, averageConfidence };
}

/**
 * Runs OCR directly in the user's browser via tesseract.js WebAssembly for an EOB.
 * The uploaded EOB image NEVER leaves the device during this step.
 */
export async function runOnDeviceEobOcr(
  imageFile: File,
  onProgress: (percent: number, statusText: string) => void
): Promise<{ rawText: string; items: EobLineItem[]; averageConfidence: number }> {
  const { rawText, averageConfidence, ocrLines } = await recognizeImageLocally(imageFile, onProgress, 'EOB');
  onProgress(98, 'Parsing EOB line items and patient responsibility locally...');
  const items = parseOcrTextIntoEobItems(rawText, averageConfidence, ocrLines);
  onProgress(100, 'Complete');
  return { rawText, items, averageConfidence };
}

/**
 * Parses raw text lines locally into structured billing line items.
 */
export function parseOcrTextIntoLineItems(
  rawText: string,
  fallbackConfidence = 85,
  lineCandidates?: OcrLineCandidate[]
): LineItem[] {
  const sourceLines: OcrLineCandidate[] =
    lineCandidates && lineCandidates.length > 0
      ? lineCandidates.filter((l) => l.text.length >= 6)
      : rawText
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length >= 6)
          .map((text) => ({ text, confidence: fallbackConfidence }));

  const items: LineItem[] = [];
  const cptRegex = /\b(\d{5}|[A-Z]\d{4})\b/;
  const priceRegex = /\$?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})|\d+(?:\.\d{2}))\s*$/i;
  const ignoreKeywords = /subtotal|total\s+due|amount\s+due|balance\s+due|payment|adjustment|discount|page\s+\d|account\s+#|statement\s+date/i;

  sourceLines.forEach(({ text: line, confidence }, index) => {
    if (ignoreKeywords.test(line)) return;

    const priceMatch = line.match(priceRegex);
    if (!priceMatch) return;

    const amount = Number(priceMatch[1].replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 500000) return;

    const withoutPrice = line.slice(0, priceMatch.index).trim();
    const cptMatch = withoutPrice.match(cptRegex);
    const cptCode = cptMatch ? cptMatch[1].toUpperCase() : '';

    let description = withoutPrice;
    if (cptMatch) {
      description = withoutPrice.replace(cptMatch[0], '').trim();
    }

    let quantity = 1;
    const qtyMatch = description.match(/\s+(\d{1,2})$/);
    if (qtyMatch) {
      const parsedQty = Number(qtyMatch[1]);
      if (parsedQty >= 1 && parsedQty <= 20) {
        quantity = parsedQty;
        description = description.slice(0, qtyMatch.index).trim();
      }
    }

    description = description.replace(/^[\-\–\—\:\|\•]+|[\-\–\—\:\|\•]+$/g, '').trim();
    if (description.length < 3 && !cptCode) return;

    const decoded = decodeLineItemLocally(cptCode, description);
    items.push({
      id: `ocr-${Date.now()}-${index}`,
      cptCode,
      rawDescription: description || `Service ${cptCode}`,
      plainEnglishTitle: decoded.plainEnglishTitle,
      plainEnglishExplanation: decoded.plainEnglishExplanation,
      category: decoded.category,
      quantity,
      unitCharge: Math.round((amount / quantity) * 100) / 100,
      totalCharge: amount,
      ocrConfidence: confidence,
      listedOnGfe: true,
    });
  });

  return items;
}

/**
 * Parses raw EOB OCR lines locally into EobLineItem records.
 * Looks for CPT/HCPCS codes + one or more dollar columns (Billed / Allowed / Plan Paid / Patient Owes)
 * and optional denial reason codes (CO-50, PR-204, etc.).
 */
export function parseOcrTextIntoEobItems(
  rawText: string,
  fallbackConfidence = 82,
  lineCandidates?: OcrLineCandidate[]
): EobLineItem[] {
  const sourceLines: OcrLineCandidate[] =
    lineCandidates && lineCandidates.length > 0
      ? lineCandidates.filter((l) => l.text.length >= 6)
      : rawText
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length >= 6)
          .map((text) => ({ text, confidence: fallbackConfidence }));

  const items: EobLineItem[] = [];
  const cptRegex = /\b(\d{5}|[A-Z]\d{4})\b/;
  const moneyRegex = /\$?\b(\d{1,3}(?:,\d{3})*\.\d{2}|\d+\.\d{2})\b/g;
  const carcRegex = /\b((?:CO|PR|OA|PI)[-\s]?\d{1,3}|N\d{3})\b/i;
  const ignoreKeywords = /total\s+claim|totals|summary|member\s+id|group\s+#|page\s+\d|this\s+is\s+not\s+a\s+bill/i;

  sourceLines.forEach(({ text: line, confidence }, index) => {
    if (ignoreKeywords.test(line)) return;
    const amounts = [...line.matchAll(moneyRegex)]
      .map((m) => Number(m[1].replace(/,/g, '')))
      .filter((n) => Number.isFinite(n) && n >= 0 && n < 500000);

    if (amounts.length === 0) return;

    const cptMatch = line.match(cptRegex);
    const cptCode = cptMatch ? cptMatch[1].toUpperCase() : '';
    const carcMatch = line.match(carcRegex);
    const denialReasonCode = carcMatch ? carcMatch[1].toUpperCase().replace(/\s+/, '-') : '';

    // Typical EOB column order: [Billed, Allowed, Plan Paid, Patient Owes]
    let billedAmount = amounts[0];
    let planAllowedAmount = amounts.length >= 2 ? amounts[1] : amounts[0];
    let planPaidAmount = amounts.length >= 3 ? amounts[2] : 0;
    let patientResponsibility = amounts[amounts.length - 1];

    if (amounts.length === 1) {
      billedAmount = amounts[0];
      planAllowedAmount = amounts[0];
      planPaidAmount = 0;
      patientResponsibility = amounts[0];
    }

    const lower = line.toLowerCase();
    const isDenied = lower.includes('denied') || lower.includes('not covered') || (planPaidAmount === 0 && Boolean(denialReasonCode));
    const isOon = /out[-\s]of[-\s]network|\boon\b|non[-\s]par/i.test(line);

    let description = line
      .replace(moneyRegex, '')
      .replace(cptRegex, '')
      .replace(carcRegex, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!description && !cptCode) return;
    description = description || `EOB Service ${cptCode}`;

    const decoded = decodeLineItemLocally(cptCode, description);
    items.push({
      id: `eob-ocr-${Date.now()}-${index}`,
      cptCode,
      rawDescription: description,
      plainEnglishTitle: decoded.plainEnglishTitle,
      billedAmount,
      planAllowedAmount,
      planPaidAmount,
      patientResponsibility,
      status: isDenied ? 'denied' : planPaidAmount > 0 && patientResponsibility > 0 ? 'partially_denied' : 'paid',
      denialReasonCode,
      denialReasonText: isDenied ? 'Extracted from EOB — verify denial explanation' : '',
      networkStatus: isOon ? 'out_of_network' : 'in_network',
      ocrConfidence: confidence,
    });
  });

  return items;
}

/**
 * Strips ALL personally identifiable information before sending line items
 * to the server's CMS benchmark comparison endpoint.
 */
export function stripPiiForBenchmark(items: LineItem[]): StrippedLineItemPayload[] {
  return items.map((item) => ({
    id: item.id,
    cptCode: (item.cptCode || '').trim().toUpperCase(),
    description: item.plainEnglishTitle || item.rawDescription,
    quantity: item.quantity,
    unitCharge: item.unitCharge,
    totalCharge: item.totalCharge,
  }));
}
