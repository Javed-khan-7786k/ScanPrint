import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface SampleSeed {
  id: string;
  fileName: string;
  mimeType: string;
  pageCount: number;
  badge: 'PDF' | 'JPG';
  description: string;
  diskPath: string;
  fileSizeBytes: number;
}

async function createSamplePdf(
  outPath: string,
  title: string,
  subtitle: string,
  pages: string[][]
): Promise<void> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 0; i < pages.length; i++) {
    const page = doc.addPage([595.28, 841.89]); // A4
    const { width, height } = page.getSize();

    // Header band
    page.drawRectangle({
      x: 0,
      y: height - 92,
      width,
      height: 92,
      color: rgb(0.043, 0.231, 0.18),
    });

    page.drawText('ScanPrint Verified Sample Document', {
      x: 42,
      y: height - 34,
      size: 10,
      font: fontBold,
      color: rgb(0.55, 0.9, 0.78),
    });

    page.drawText(title, {
      x: 42,
      y: height - 62,
      size: 20,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    page.drawText(`${subtitle}  •  Page ${i + 1} of ${pages.length}`, {
      x: 42,
      y: height - 122,
      size: 11,
      font: fontRegular,
      color: rgb(0.3, 0.4, 0.36),
    });

    page.drawLine({
      start: { x: 42, y: height - 134 },
      end: { x: width - 42, y: height - 134 },
      thickness: 1,
      color: rgb(0.82, 0.89, 0.86),
    });

    let cursorY = height - 168;
    for (const line of pages[i]) {
      page.drawText(line, {
        x: 42,
        y: cursorY,
        size: 12,
        font: fontRegular,
        color: rgb(0.08, 0.16, 0.13),
      });
      cursorY -= 24;
    }

    page.drawText('Auto-deletes after customer timer expires • ScanPrint', {
      x: 42,
      y: 36,
      size: 9,
      font: fontRegular,
      color: rgb(0.45, 0.55, 0.52),
    });
  }

  const bytes = await doc.save();
  fs.writeFileSync(outPath, bytes);
}

function createSampleSvgImage(outPath: string): void {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="620" viewBox="0 0 900 620">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0B3B2E"/>
      <stop offset="100%" stop-color="#14B885"/>
    </linearGradient>
  </defs>
  <rect width="900" height="620" fill="#F2F7F5"/>
  <rect x="44" y="44" width="812" height="532" rx="28" fill="#FFFFFF" stroke="#D3E4DD" stroke-width="3"/>
  <rect x="44" y="44" width="812" height="120" rx="28" fill="url(#bg)"/>
  <text x="84" y="106" font-family="Arial, sans-serif" font-size="34" font-weight="700" fill="#FFFFFF">ScanPrint Sample Photo Print</text>
  <text x="84" y="140" font-family="Arial, sans-serif" font-size="18" fill="#D9F4EA">High-contrast Color / A4 / Instant Auto-Delete</text>
  <circle cx="210" cy="360" r="105" fill="#D9F4EA"/>
  <circle cx="210" cy="336" r="42" fill="#0E7C5B"/>
  <path d="M138 440 C152 390, 268 390, 282 440" fill="#0B3B2E"/>
  <rect x="358" y="256" width="440" height="32" rx="8" fill="#0D241D"/>
  <rect x="358" y="310" width="340" height="20" rx="6" fill="#536B63" opacity="0.5"/>
  <rect x="358" y="348" width="390" height="20" rx="6" fill="#536B63" opacity="0.35"/>
  <rect x="358" y="404" width="210" height="54" rx="14" fill="#0E7C5B"/>
  <text x="394" y="438" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#FFFFFF">READY TO PRINT</text>
</svg>`;
  fs.writeFileSync(outPath, svg, 'utf-8');
}

export async function ensureSampleDocuments(samplesDir: string): Promise<SampleSeed[]> {
  fs.mkdirSync(samplesDir, { recursive: true });

  const notesPath = path.join(samplesDir, 'Notes.pdf');
  const formPath = path.join(samplesDir, 'Form.pdf');
  const photoPath = path.join(samplesDir, 'Photo.svg');

  if (!fs.existsSync(notesPath)) {
    await createSamplePdf(
      notesPath,
      'Engineering Physics — Lecture Notes',
      'Notes.pdf • Customer Upload',
      [
        [
          '1. Maxwell Equations & Electromagnetic Wave Propagation',
          '   • Gauss Law for Electricity and Magnetism in dielectric media.',
          '   • Faraday Law of Induction and Ampere-Maxwell relation.',
          '   • Wave equation derivation in free space (c = 1 / sqrt(mu0 * eps0)).',
          '',
          '2. Quantum Mechanics Foundations',
          '   • De Broglie wavelength: lambda = h / p.',
          '   • Time-independent Schrodinger equation for 1D potential well.',
          '   • Probability density and normalization condition.',
        ],
        [
          '3. Semiconductor & Fiber Optics Quick Revision',
          '   • Intrinsic vs Extrinsic (n-type, p-type) carrier concentration.',
          '   • Hall Effect voltage and mobility measurement.',
          '   • Numerical Aperture (NA) and Acceptance Angle in optical fibers.',
          '',
          'Print Preferences Requested:',
          '   • 2 Copies • Color • A4 • Single Side',
        ],
      ]
    );
  }

  if (!fs.existsSync(formPath)) {
    await createSamplePdf(
      formPath,
      'University Examination Application Form',
      'Form.pdf • Confidential Document',
      [
        [
          'Applicant Name: Aarav Sharma',
          'Enrollment No.: 2026-CS-0418',
          'Department: Computer Science & Engineering',
          'Semester: VI (Regular)',
          '',
          'Submitted via ScanPrint Privacy QR:',
          'This document automatically deletes from the shop dashboard',
          'immediately after the customer timer expires.',
        ],
      ]
    );
  }

  if (!fs.existsSync(photoPath)) {
    createSampleSvgImage(photoPath);
  }

  return [
    {
      id: 'sample-notes',
      fileName: 'Notes.pdf',
      mimeType: 'application/pdf',
      pageCount: 2,
      badge: 'PDF',
      description: '2 pages • Lecture notes sample',
      diskPath: notesPath,
      fileSizeBytes: fs.statSync(notesPath).size,
    },
    {
      id: 'sample-form',
      fileName: 'Form.pdf',
      mimeType: 'application/pdf',
      pageCount: 1,
      badge: 'PDF',
      description: '1 page • Confidential form sample',
      diskPath: formPath,
      fileSizeBytes: fs.statSync(formPath).size,
    },
    {
      id: 'sample-photo',
      fileName: 'Photo.svg',
      mimeType: 'image/svg+xml',
      pageCount: 1,
      badge: 'JPG',
      description: '1 image • Color print sample',
      diskPath: photoPath,
      fileSizeBytes: fs.statSync(photoPath).size,
    },
  ];
}
