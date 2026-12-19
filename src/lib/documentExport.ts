import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';

const DRAFT_FOOTER =
  'DRAFT — PREPARED WITH AI ASSISTANCE ON NYAYA ONE. Verify all facts, statutory sections, limitation periods, and citations with a qualified Indian advocate before execution or filing.';

export async function exportDraftToDocx(title: string, content: string): Promise<void> {
  const lines = content.split(/\r?\n/);
  const children: Paragraph[] = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: DRAFT_FOOTER,
          italics: true,
          size: 18,
          color: '64748B',
        }),
      ],
      spacing: { after: 300 },
    }),
  ];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      children.push(new Paragraph({ text: '', spacing: { after: 100 } }));
      continue;
    }
    if (line.startsWith('### ')) {
      children.push(
        new Paragraph({
          text: line.replace(/^###\s+/, ''),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 160, after: 80 },
        })
      );
    } else if (line.startsWith('## ')) {
      children.push(
        new Paragraph({
          text: line.replace(/^##\s+/, ''),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
        })
      );
    } else if (line.startsWith('# ')) {
      children.push(
        new Paragraph({
          text: line.replace(/^#\s+/, ''),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 200, after: 120 },
        })
      );
    } else {
      const clean = line.replace(/\*\*(.*?)\*\*/g, '$1');
      children.push(
        new Paragraph({
          children: [new TextRun({ text: clean, size: 22 })],
          spacing: { after: 100 },
        })
      );
    }
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(doc);
  const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'nyaya-draft';
  saveAs(blob, `${safeName}.docx`);
}

export function exportDraftToPdf(title: string, content: string): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  const titleLines = doc.splitTextToSize(title, maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 18 + 8;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const disclaimerLines = doc.splitTextToSize(DRAFT_FOOTER, maxWidth);
  doc.text(disclaimerLines, margin, y);
  y += disclaimerLines.length * 11 + 14;

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);

  const rawLines = content.split(/\r?\n/);
  for (const raw of rawLines) {
    const clean = raw.replace(/^#+\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1');
    const isHeading = raw.trim().startsWith('#');
    doc.setFont('helvetica', isHeading ? 'bold' : 'normal');
    doc.setFontSize(isHeading ? 11.5 : 10);

    const wrapped = doc.splitTextToSize(clean || ' ', maxWidth);
    for (const wLine of wrapped) {
      if (y > pageHeight - 56) {
        doc.addPage();
        y = 52;
      }
      doc.text(wLine, margin, y);
      y += isHeading ? 15 : 13.5;
    }
    if (!raw.trim()) y += 6;
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`NYAYA ONE Draft · Page ${i} of ${totalPages}`, margin, pageHeight - 28);
  }

  const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'nyaya-draft';
  doc.save(`${safeName}.pdf`);
}
