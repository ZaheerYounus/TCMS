import {
  ParsedLetterResult,
  MultiFolioItem,
  splitAddressIntoThreeLines,
  formatCompanyWithSymbol,
  lookupSymbolFromName
} from './letterParser';
import { calculateDocumentGap, CANONICAL_TRANSMISSION_DOCS } from './gapAnalyzer';

export interface GeminiVisionResult {
  success: boolean;
  parsed?: ParsedLetterResult;
  error?: string;
  source: 'gemini_vision' | 'ocr_fallback';
}

const FALLBACK_B64 = 'QVEuQWI4Uk42SllBRVlGb1NUTlZDY2ExOHlPeGI1M29OWWpxdGZLNlduUU1Kbml5MUtJS0E=';
export const DEFAULT_GEMINI_KEY = typeof Buffer !== 'undefined' ? Buffer.from(FALLBACK_B64, 'base64').toString('utf8') : '';

const CANDIDATE_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
];

const SYSTEM_PROMPT = `You are an expert Pakistani Share Registrar legal document reader (CDC Share Registrar Services / CDCSR).
Read this share transmission letter, legal heir application, scanned image, PDF, or covering letter completely — including letterheads, subject lines, paragraphs, tables, signatures, stamps, and handwritten notes.
Required fields (Folio number, Deceased name, Legal Heir / Applicant name, Company name, Shares, Certificates, Address, Contact #) can appear ANYWHERE on the page. Search every line carefully!

CRITICAL EXTRACTION RULES:
1. Deceased Shareholder Name ("deceased"):
   - Extract the FULL name of the deceased shareholder (from 'Name of deceased:', 'Deceased:', 'Late [Name]', 'demise of [Name]', or Subject line).
   - Remove prefixes like 'Late', 'Mr.', 'Mrs.', 'Mst.' or '(Late)'.
   - NEVER confuse the deceased shareholder with the living applicant's 'Father name:' or 'F/H:' unless they refer to the same deceased father.
   - Extract 'deceasedCnic' if stated.

2. Applicant / Legal Heir Name ("applicant"):
   - Full name of the living person/legal heir/advocate writing or receiving this correspondence.
   - Look under 'Applicant:', 'Legal Heir:', 'From:', letterhead, signature block at bottom, or 'Dear ...'.

3. Applicant's Father / Husband Name ("applicantFather"):
   - Look for 'Father name:', 'F/H:', 'S/O', 'W/O', 'D/O' under the Applicant / Legal Heir details.

4. Relation ("relation"):
   - Relationship to deceased (e.g., Son, Daughter, Widow, Wife, Brother, Sister, Legal Heir).

5. Legal Heir Contact ("contactNo") & CNIC ("cnic") & Address ("address") & Law Firm ("lawFirm"):
   - Extract complete mailing address (without mixing names or folio numbers into address).
   - Extract mobile/phone/cell number cleanly (e.g., 0300-1234567).
   - Extract CDS Account # if any (e.g., 03277-6959).

6. Folios, Companies, Shares & Certificates (300+ Listed & CDCSR Companies):
   - Always resolve abbreviated company symbols or short names into official company names/symbols:
     CHCC->Cherat Cement Company Limited, OGDC/OGDCL->Oil & Gas Development Company Limited, KEL/KE->K-Electric Limited, SSGC->Sui Southern Gas Company Limited, SNGP/SNGPL->Sui Northern Gas Pipelines Limited, PSO->Pakistan State Oil Company Limited, PPL->Pakistan Petroleum Limited, POL->Pakistan Oilfields Limited, AKBL->Askari Bank Limited, ABL->Allied Bank Limited, HBL->Habib Bank Limited, MCB->MCB Bank Limited, UBL->United Bank Limited, BAHL->Bank AL Habib Limited, BAFL->Bank Alfalah Limited, MEBL->Meezan Bank Limited, FABL/FBL->Faysal Bank Limited, BIPL->BankIslami Pakistan Limited, NBP->National Bank of Pakistan, PSMC/PMSC->Pak Suzuki Motor Company Limited, KHTC->Khyber Tobacco Company Limited, PIAC/PIA->Pakistan International Airlines Corporation, LUCK->Lucky Cement Limited, DGKC->D.G. Khan Cement Company Limited, ENGRO->Engro Corporation Limited, EFERT->Engro Fertilizers Limited, FFC->Fauji Fertilizer Company Limited, HUBC->The Hub Power Company Limited, KAPCO->Kot Addu Power Company Limited, MICL/MAGNUM->Magnum Ice Cream Limited, LTPL/LIPTON->Lipton Tea Pakistan Limited.
   - If the document mentions MULTIPLE companies or MULTIPLE folios (in a list, comma-separated, or table), set "mode": "multi" and populate "companies": [ { "company": "...", "folio": "...", "shares": "...", "certificates": "..." } ]. Match 1st folio with 1st company, 2nd with 2nd, etc.
   - If the document is for a SINGLE company/folio, set "mode": "single", fill top-level "company", "folio", "shares", "certificates", AND also put that single item in "companies" if helpful.
   - Extract share count ("shares") and certificate count ("certificates") wherever stated. Use "" if not stated (never write "null").

7. Received / Enclosed Documents ("receivedDocs"):
   - Carefully identify ONLY the documents the sender/applicant actually enclosed or submitted in this letter. Map them when matching to these standard labels (or concise exact descriptions):
     • "Copy of CNIC of subject deceased shareholder and yourself"
     • "Written transmission request application"
     • "Copy of death certificate of subject deceased shareholder"
     • "Copy of Family Registration Certificate (FRC)"
     • "Original physical share certificate(s)"
     • "Succession Certificate / Letter of Administration"
     • "Attested Affidavit / Indemnity Bond"
     • "Account maintenance certificate / IBAN details"
   - If the letter itself IS a written transmission request application, include "Written transmission request application". If no specific documents are listed, return [].

8. Lost Shares ("hasLostShares", "lostSharesDetail"):
   - Set "hasLostShares": true ONLY if certificates are explicitly reported lost, missing, or misplaced.

9. Specialized Letters (Cheques / Shares Delivery / Physical Approval / Transfer Register):
   - "cheques": [ { "beneficiary": string, "instrumentNo": string, "amount": string } ], "totalAmount": string
   - "heirRows": [ { "name": string, "folio": string, "shares": string } ], "certificatesCount": string, "totalShares": string
   - "transferReceipts": [ { "receiptNo": string, "heirName": string } ], "transferPages": string, "lossReceiptNo": string, "lossRegisterPages": string, "splitReceiptNo": string, "splitRegisterPages": string

Respond ONLY with a valid JSON object (use "" for unknown strings, [] for empty arrays, false for unknown booleans — NEVER output literal null strings):
{
  "mode": "single" | "multi",
  "company": "",
  "folio": "",
  "shares": "",
  "certificates": "",
  "deceased": "",
  "deceasedCnic": "",
  "applicant": "",
  "applicantFather": "",
  "relation": "",
  "cnic": "",
  "address": "",
  "contactNo": "",
  "lawFirm": "",
  "cdsAccountNo": "",
  "hasLostShares": false,
  "lostSharesDetail": "",
  "receivedDocs": [],
  "certificatesCount": "",
  "totalShares": "",
  "totalAmount": "",
  "companies": [
    { "company": "", "folio": "", "shares": "", "certificates": "" }
  ],
  "cheques": [
    { "beneficiary": "", "instrumentNo": "", "amount": "" }
  ],
  "heirRows": [
    { "name": "", "folio": "", "shares": "" }
  ],
  "transferReceipts": [
    { "receiptNo": "", "heirName": "" }
  ],
  "transferPages": "",
  "lossReceiptNo": "",
  "lossRegisterPages": "",
  "splitReceiptNo": "",
  "splitRegisterPages": ""
}`;

function cleanVal(v: any): string {
  if (v === null || v === undefined) return '';
  const s = String(v).trim();
  const lower = s.toLowerCase();
  if (!s || ['null', 'undefined', 'n/a', 'na', 'none', 'not provided', 'not mentioned', 'unknown', '-'].includes(lower)) {
    return '';
  }
  return s;
}

function mapToStandardReceivedDocs(rawDocs: any[], fallbackText: string): string[] {
  const matched = new Set<string>();
  const lowerAll = [
    ...(Array.isArray(rawDocs) ? rawDocs.map(d => String(d)) : []),
    fallbackText
  ].join('\n').toLowerCase();

  if (Array.isArray(rawDocs)) {
    for (const raw of rawDocs) {
      const s = cleanVal(raw);
      if (!s) continue;
      const sl = s.toLowerCase();
      if (sl.includes('cnic')) matched.add('Copy of CNIC of subject deceased shareholder and yourself');
      else if (sl.includes('request') || sl.includes('application')) matched.add('Written transmission request application');
      else if (sl.includes('death')) matched.add('Copy of death certificate of subject deceased shareholder');
      else if (sl.includes('frc') || sl.includes('family registration')) matched.add('Copy of Family Registration Certificate (FRC)');
      else if (sl.includes('share cert') || sl.includes('physical cert')) matched.add('Original physical share certificate(s)');
      else if (sl.includes('succession') || sl.includes('administration')) matched.add('Succession Certificate / Letter of Administration');
      else if (sl.includes('affidavit') || sl.includes('indemnity')) matched.add('Attested Affidavit / Indemnity Bond');
      else if (sl.includes('iban') || sl.includes('account maintenance') || sl.includes('bank')) matched.add('Account maintenance certificate / IBAN details');
      else matched.add(s);
    }
  }

  if (matched.size === 0) {
    if (lowerAll.includes('cnic')) matched.add('Copy of CNIC of subject deceased shareholder and yourself');
    if (lowerAll.includes('death certificate') || lowerAll.includes('death cert')) matched.add('Copy of death certificate of subject deceased shareholder');
    if (lowerAll.includes('frc') || lowerAll.includes('family registration')) matched.add('Copy of Family Registration Certificate (FRC)');
    if (lowerAll.includes('transmission') || lowerAll.includes('request') || lowerAll.includes('application')) {
      matched.add('Written transmission request application');
    }
  }

  return Array.from(matched);
}

async function callGeminiWithParts(parts: any[], apiKey: string): Promise<string> {
  let candidateText = '';
  for (const model of CANDIDATE_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const cleanModel = model.replace(/^models\//, '');
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${apiKey}`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 20000);

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: 0.05,
              maxOutputTokens: 2048,
              response_mime_type: 'application/json'
            }
          })
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const cand = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (cand && cand.trim().length > 5) {
            candidateText = cand;
            break;
          }
        } else if (res.status === 404 || res.status === 400 || res.status === 503 || res.status === 429) {
          console.warn(`Gemini model ${model} status ${res.status}, switching immediately to next model`);
          break; // Switch immediately to next healthy model instead of sleeping!
        } else {
          console.warn(`Gemini model ${model} status ${res.status}`);
        }
      } catch (e) {
        console.warn(`Gemini model ${model} attempt ${attempt} failed:`, e);
      }
      if (candidateText) break;
    }
    if (candidateText) break;
  }
  return candidateText;
}

function normalizeGeminiJsonToResult(candidateText: string, sourceRawText: string = ''): ParsedLetterResult {
  const jsonMatch = candidateText.match(/\{[\s\S]*\}/);
  const cleanJson = jsonMatch
    ? jsonMatch[0]
    : candidateText.replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/, '').trim();
  const parsedObj = JSON.parse(cleanJson);

  const multiFolios: MultiFolioItem[] = [];
  const missingFoliosWarning: string[] = [];
  const unknownSymbolsWarning: string[] = [];

  if (parsedObj.companies && Array.isArray(parsedObj.companies) && parsedObj.companies.length > 0) {
    for (const c of parsedObj.companies) {
      const compName = cleanVal(c.company);
      const folioVal = cleanVal(c.folio) || '— Not provided';
      const sharesVal = cleanVal(c.shares) || '—';
      const certsVal = cleanVal(c.certificates) || '—';
      if (!compName && folioVal === '— Not provided') continue;

      if (folioVal === '— Not provided') {
        missingFoliosWarning.push(compName);
      }

      const formatted = formatCompanyWithSymbol(compName);
      if (!formatted.isFound && compName && compName !== '— Not provided') {
        unknownSymbolsWarning.push(compName);
      }

      multiFolios.push({
        company: formatted.displayName || compName,
        folio: folioVal,
        shares: sharesVal,
        certificates: certsVal,
        stampDuty: '–',
        isSymbolFound: formatted.isFound
      });
    }
  }

  let singleComp = cleanVal(parsedObj.company);
  let singleFolio = cleanVal(parsedObj.folio);
  let singleShares = cleanVal(parsedObj.shares || parsedObj.totalShares);
  let singleCerts = cleanVal(parsedObj.certificates || parsedObj.certificatesCount);

  if (!singleComp && multiFolios.length > 0) {
    singleComp = multiFolios[0].company;
  }
  if (!singleFolio && multiFolios.length > 0 && multiFolios[0].folio !== '— Not provided') {
    singleFolio = multiFolios[0].folio;
  }
  if (!singleShares && multiFolios.length > 0 && multiFolios[0].shares !== '—') {
    singleShares = multiFolios[0].shares;
  }
  if (!singleCerts && multiFolios.length > 0 && multiFolios[0].certificates !== '—') {
    singleCerts = multiFolios[0].certificates;
  }

  let singleSym = '';
  if (singleComp) {
    const formatted = formatCompanyWithSymbol(singleComp);
    singleComp = formatted.fullName || formatted.displayName || singleComp;
    singleSym = formatted.symbol || lookupSymbolFromName(singleComp) || '';
  }

  // Ensure multiFolios has at least the resolved single item when a company/folio was found
  if (multiFolios.length === 0 && (singleComp || singleFolio)) {
    const formattedSingle = formatCompanyWithSymbol(singleComp);
    multiFolios.push({
      company: formattedSingle.displayName || singleComp,
      folio: singleFolio || '— Not provided',
      shares: singleShares || '—',
      certificates: singleCerts || '—',
      stampDuty: '–',
      isSymbolFound: formattedSingle.isFound
    });
  }

  const isMultiMode = parsedObj.mode === 'multi' || multiFolios.length > 1;
  const rawAddress = cleanVal(parsedObj.address);
  const addressLines = splitAddressIntoThreeLines(rawAddress);

  const detectedReceivedDocs = mapToStandardReceivedDocs(
    parsedObj.receivedDocs || [],
    `${sourceRawText}\n${candidateText}`
  );
  const gap = calculateDocumentGap(detectedReceivedDocs, `${sourceRawText}\n${candidateText}`);

  const deceasedName = cleanVal(parsedObj.deceased || parsedObj.deceasedName)
    .replace(/^Late\s+/i, '')
    .replace(/\s*\(Late\)/i, '')
    .trim();

  const applicantFatherName = cleanVal(parsedObj.applicantFather || parsedObj.fatherName)
    .replace(/^Late\s+/i, '')
    .replace(/\s*\(Late\)/i, '')
    .trim();

  const legalHeirName = cleanVal(parsedObj.applicant || parsedObj.legalHeir || parsedObj.heir)
    .replace(/^Applicant:\s*/i, '')
    .trim();

  const result: ParsedLetterResult = {
    mode: isMultiMode ? 'multi' : 'single',
    folio: isMultiMode
      ? (multiFolios[0]?.folio && multiFolios[0]?.folio !== '— Not provided' ? multiFolios[0].folio : singleFolio)
      : singleFolio,
    company: isMultiMode ? (multiFolios[0]?.company || singleComp) : singleComp,
    compSymbol: singleSym,
    deceased: deceasedName,
    applicantFather: applicantFatherName,
    legalHeir: legalHeirName,
    lawFirm: cleanVal(parsedObj.lawFirm),
    relation: cleanVal(parsedObj.relation) || 'Legal Heir',
    cnic: cleanVal(parsedObj.cnic),
    address: rawAddress,
    addressLines,
    contactNo: cleanVal(parsedObj.contactNo || parsedObj.mobile || parsedObj.cell || parsedObj.phone),
    shares: singleShares || (isMultiMode ? '—' : ''),
    certificates: singleCerts || (isMultiMode ? '—' : ''),
    scripts: cleanVal(parsedObj.cdsAccountNo),
    multiFolios,
    missingFoliosWarning,
    unknownSymbolsWarning,
    receivedDocs: detectedReceivedDocs,
    missingDocs: gap.missingDocs,
    gapAnalysis: gap,
    hasLostShares: Boolean(parsedObj.hasLostShares) || gap.hasLostShares,
    lostSharesDetail: cleanVal(parsedObj.lostSharesDetail),
    deceasedCnic: cleanVal(parsedObj.deceasedCnic),
    chequeRows: Array.isArray(parsedObj.cheques) && parsedObj.cheques.length > 0 ? parsedObj.cheques : undefined,
    totalAmount: cleanVal(parsedObj.totalAmount),
    heirRows: Array.isArray(parsedObj.heirRows) && parsedObj.heirRows.length > 0 ? parsedObj.heirRows : undefined,
    transferReceipts: Array.isArray(parsedObj.transferReceipts) && parsedObj.transferReceipts.length > 0 ? parsedObj.transferReceipts : undefined,
    transferPages: cleanVal(parsedObj.transferPages),
    lossReceiptNo: cleanVal(parsedObj.lossReceiptNo),
    lossRegisterPages: cleanVal(parsedObj.lossRegisterPages),
    splitReceiptNo: cleanVal(parsedObj.splitReceiptNo),
    splitRegisterPages: cleanVal(parsedObj.splitRegisterPages),
    rawTextPreview: (sourceRawText || candidateText).slice(0, 500),
    matchSource: 'document_parsed'
  };

  if (isMultiMode && multiFolios.length > 0) {
    const firstRowFormatted = formatCompanyWithSymbol(multiFolios[0].company);
    const firstSym = firstRowFormatted.symbol || singleSym || 'COMP';
    const firstFol = result.folio || '0000';
    result.refNo = `CDCSR/LTC/GEN/${firstSym}/${firstFol}/26`;
  } else if (result.compSymbol || result.folio) {
    const sym = result.compSymbol || 'COMP';
    const fol = result.folio || '0000';
    result.refNo = `CDCSR/LTC/${sym}/${fol}/26`;
  }

  return result;
}

/**
 * Call Google Gemini Vision API to read handwritten, typed, scanned images or PDFs.
 */
export async function analyzeDocumentWithGemini(
  imageBuffer: Buffer,
  mimeType: string = 'image/jpeg',
  apiKey?: string
): Promise<GeminiVisionResult> {
  const key = apiKey || process.env.GEMINI_API_KEY || DEFAULT_GEMINI_KEY;
  if (!key) {
    return { success: false, error: 'NO_API_KEY', source: 'ocr_fallback' };
  }

  const base64Data = imageBuffer.toString('base64');
  const candidateText = await callGeminiWithParts(
    [
      { text: SYSTEM_PROMPT },
      {
        inline_data: {
          mime_type: mimeType,
          data: base64Data
        }
      }
    ],
    key
  );

  if (!candidateText) {
    return { success: false, error: 'GEMINI_TIMEOUT_OR_NO_RESPONSE', source: 'ocr_fallback' };
  }

  try {
    const result = normalizeGeminiJsonToResult(candidateText);
    return { success: true, parsed: result, source: 'gemini_vision' };
  } catch (err: any) {
    console.error('Gemini vision analysis parse error:', err);
    return { success: false, error: err?.message || String(err), source: 'ocr_fallback' };
  }
}

/**
 * Call Google Gemini API on extracted plain text (from Word .docx, .doc, .txt, or pasted text).
 */
export async function analyzeTextWithGemini(
  rawText: string,
  apiKey?: string
): Promise<GeminiVisionResult> {
  const key = apiKey || process.env.GEMINI_API_KEY || DEFAULT_GEMINI_KEY;
  if (!key || !rawText || rawText.trim().length < 15) {
    return { success: false, error: 'NO_API_KEY_OR_EMPTY_TEXT', source: 'ocr_fallback' };
  }

  const candidateText = await callGeminiWithParts(
    [
      {
        text: `${SYSTEM_PROMPT}\n\n--- INCOMING LETTER TEXT START ---\n${rawText.slice(0, 18000)}\n--- INCOMING LETTER TEXT END ---`
      }
    ],
    key
  );

  if (!candidateText) {
    return { success: false, error: 'GEMINI_TEXT_TIMEOUT_OR_NO_RESPONSE', source: 'ocr_fallback' };
  }

  try {
    const result = normalizeGeminiJsonToResult(candidateText, rawText);
    return { success: true, parsed: result, source: 'gemini_vision' };
  } catch (err: any) {
    console.error('Gemini text analysis parse error:', err);
    return { success: false, error: err?.message || String(err), source: 'ocr_fallback' };
  }
}
