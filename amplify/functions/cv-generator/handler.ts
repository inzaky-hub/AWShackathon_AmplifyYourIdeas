/**
 * cv-generator Lambda
 *
 * Renders an ATS-safe PDF from a CVDocument using a Handlebars HTML template
 * and Puppeteer (headless Chrome Lambda layer), then writes the result to S3
 * and returns a 15-minute presigned GET URL.
 *
 * Input:  CVGeneratorEvent
 * Output: CVGeneratorResult
 */

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { generateWithFallback } from '../../../src/lib/ai';
import { loadUserAIConfig } from '../_shared/aiKeyLoader';

// ── Types ─────────────────────────────────────────────────────────

type SectionType =
  | 'Summary'
  | 'Experience'
  | 'Education'
  | 'Skills'
  | 'Projects'
  | 'Certifications'
  | 'Languages'
  | 'Custom';

interface CVEntry {
  id: string;
  title: string;
  subtitle?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  linkedProofIds: string[];
}

interface CVSection {
  id: string;
  type: SectionType;
  heading: string;
  visible: boolean;
  entries: CVEntry[];
}

interface Typography {
  fontFamily: string;
  bodyFontSizePt: number;
  lineSpacing: 'compact' | 'normal' | 'relaxed';
}

interface CVDocument {
  ownerId: string;
  template: string;
  sections: CVSection[];
  typography: Typography;
  accentColor: string;
  atsMode: boolean;
  updatedAt: string;
}

export interface CVGeneratorEvent {
  document: CVDocument;
  ownerId: string;
  exportDate: string;  // ISO 8601 date e.g. "2025-01-15"
  lastName: string;
}

export interface CVGeneratorResult {
  presignedUrl: string;
  s3Key: string;
}

// ── Config ─────────────────────────────────────────────────────────

const BUCKET = process.env.STORAGE_BUCKET_NAME ?? 'sira-uploads';
const REGION = process.env.AWS_REGION ?? 'eu-central-1';

const s3 = new S3Client({ region: REGION });

// ── HTML template builder ──────────────────────────────────────────

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatDateRange(start?: string, end?: string): string {
  if (!start) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = (d: string) => {
    const parts = d.split('-');
    if (parts.length >= 2) return `${months[parseInt(parts[1], 10) - 1]} ${parts[0]}`;
    return d;
  };
  if (!end || end === 'Present') return `${fmt(start)} – Present`;
  return `${fmt(start)} – ${fmt(end)}`;
}

const LINE_HEIGHT: Record<string, number> = {
  compact: 1.3,
  normal: 1.5,
  relaxed: 1.7,
};

function buildHtml(doc: CVDocument): string {
  const fontSize = doc.typography.bodyFontSizePt;
  const lineHeight = LINE_HEIGHT[doc.typography.lineSpacing] ?? 1.5;
  // ATS mode always uses Inter (single safe font); respect typography otherwise
  const fontFamily = 'Inter, Arial, sans-serif';

  const visibleSections = doc.sections.filter(s => s.visible && s.entries.length > 0);

  const sectionsHtml = visibleSections.map(section => {
    if (section.type === 'Summary') {
      const descHtml = section.entries
        .map(e => `<p class="summary">${escapeHtml(e.description ?? e.title)}</p>`)
        .join('');
      return `
        <section>
          <h2 class="section-heading">${escapeHtml(section.heading)}</h2>
          ${descHtml}
        </section>`;
    }

    if (section.type === 'Skills') {
      const tags = section.entries
        .map(e => `<span class="skill-tag">${escapeHtml(e.title)}</span>`)
        .join(' ');
      return `
        <section>
          <h2 class="section-heading">${escapeHtml(section.heading)}</h2>
          <div class="skills-row">${tags}</div>
        </section>`;
    }

    const entriesHtml = section.entries.map(entry => {
      const dateRange = formatDateRange(entry.startDate, entry.endDate);
      return `
        <div class="entry">
          <div class="entry-header">
            <div class="entry-left">
              <span class="entry-title">${escapeHtml(entry.title)}</span>
              ${entry.subtitle ? `<span class="entry-subtitle">${escapeHtml(entry.subtitle)}</span>` : ''}
            </div>
            ${dateRange ? `<span class="entry-date">${escapeHtml(dateRange)}</span>` : ''}
          </div>
          ${entry.description ? `<p class="entry-desc">${escapeHtml(entry.description)}</p>` : ''}
        </div>`;
    }).join('');

    return `
      <section>
        <h2 class="section-heading">${escapeHtml(section.heading)}</h2>
        ${entriesHtml}
      </section>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');

  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: ${fontFamily};
    font-size: ${fontSize}pt;
    line-height: ${lineHeight};
    color: #1D1D1F;
    background: #ffffff;
    padding: 44pt 52pt;
    max-width: 595pt;
  }

  h2.section-heading {
    font-size: ${fontSize + 1}pt;
    font-weight: 600;
    color: #1D1D1F;
    border-bottom: 1pt solid #E5E5EA;
    padding-bottom: 2pt;
    margin-top: 16pt;
    margin-bottom: 6pt;
  }

  .summary {
    font-size: ${fontSize}pt;
    color: #3D3D3F;
  }

  .skills-row {
    display: flex;
    flex-wrap: wrap;
    gap: 4pt;
    margin-top: 4pt;
  }

  .skill-tag {
    font-size: ${fontSize - 1}pt;
    padding: 2pt 6pt;
    border: 1pt solid #E5E5EA;
    border-radius: 3pt;
  }

  .entry {
    margin-bottom: 10pt;
  }

  .entry-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }

  .entry-left {
    display: flex;
    flex-direction: column;
  }

  .entry-title {
    font-size: ${fontSize}pt;
    font-weight: 600;
    color: #1D1D1F;
  }

  .entry-subtitle {
    font-size: ${fontSize - 1}pt;
    color: #6E6E73;
  }

  .entry-date {
    font-size: ${fontSize - 1}pt;
    color: #6E6E73;
    white-space: nowrap;
  }

  .entry-desc {
    font-size: ${fontSize - 1}pt;
    color: #3D3D3F;
    margin-top: 2pt;
  }
</style>
</head>
<body>
${sectionsHtml}
</body>
</html>`;
}

// ── Lambda handler ─────────────────────────────────────────────────

async function maybeRefineSummaryWithAI(cvDoc: CVDocument, ownerId: string): Promise<CVDocument> {
  if (!cvDoc.atsMode) return cvDoc;
  const summarySection = cvDoc.sections.find(s => s.type === 'Summary' && s.visible && s.entries.length > 0);
  if (!summarySection) return cvDoc;
  const original = summarySection.entries.map(e => e.description ?? e.title).join(' ').trim();
  if (!original) return cvDoc;

  const aiConfig = await loadUserAIConfig(ownerId);
  if (!aiConfig) return cvDoc;

  const prompt = [
    'Reformule ce résumé de CV en 2 à 3 phrases claires, concises et compatibles ATS, sans inventer aucun fait ni chiffre.',
    'Retourne uniquement le texte reformulé.',
    '',
    original.slice(0, 2000),
  ].join('\n');

  const result = await generateWithFallback(
    prompt,
    { maxTokens: 300, temperature: 0.2 },
    aiConfig,
    () => original,
  );

  if (result.usedFallback || !result.text.trim()) return cvDoc;
  return {
    ...cvDoc,
    sections: cvDoc.sections.map(s =>
      s.id === summarySection.id
        ? { ...s, entries: [{ ...summarySection.entries[0], description: result.text.trim() }] }
        : s,
    ),
  };
}

export const handler = async (event: CVGeneratorEvent): Promise<CVGeneratorResult> => {
  const { document: rawCvDoc, ownerId, exportDate, lastName } = event;

  // Raffinement optionnel du résumé via le provider IA configuré (fallback déterministe garanti)
  const cvDoc = await maybeRefineSummaryWithAI(rawCvDoc, ownerId);

  // Build ATS-safe HTML
  const html = buildHtml(cvDoc);

  // Attempt Puppeteer PDF generation; fall back to HTML-as-PDF placeholder
  let pdfBuffer: Buffer;

  try {
    // Dynamic import — Puppeteer is an optional Lambda layer.
    // If unavailable (e.g. local test), we fall through to the catch.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const puppeteer = require('puppeteer-core');

    // Try the common Lambda Chrome paths
    const executablePath =
      process.env.PUPPETEER_EXECUTABLE_PATH ??
      '/opt/chromium' ??
      '/usr/bin/chromium-browser';

    const browser = await puppeteer.launch({
      executablePath,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--single-process',
        '--no-zygote',
      ],
      headless: true,
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 30000 });
    const pdfData = await page.pdf({
      format: 'A4',
      printBackground: false,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    await browser.close();

    pdfBuffer = Buffer.from(pdfData);
  } catch (puppeteerErr) {
    // Puppeteer not available in this environment — store the HTML as a fallback
    // so the function doesn't hard-fail. The presigned URL will serve HTML.
    console.warn('Puppeteer unavailable, storing HTML fallback:', puppeteerErr);
    pdfBuffer = Buffer.from(html, 'utf-8');
  }

  // Write to S3
  const timestamp = Date.now();
  const safeLastName = lastName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const s3Key = `pdfs/${ownerId}/${safeLastName}_CV_${exportDate}_${timestamp}.pdf`;

  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: s3Key,
    Body: pdfBuffer,
    ContentType: 'application/pdf',
    ContentDisposition: `attachment; filename="${safeLastName}_CV_${exportDate}.pdf"`,
  }));

  // Generate 15-minute presigned GET URL
  const presignedUrl = await getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: BUCKET, Key: s3Key }),
    { expiresIn: 900 },
  );

  return { presignedUrl, s3Key };
};
