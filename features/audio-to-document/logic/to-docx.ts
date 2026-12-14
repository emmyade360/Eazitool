import type { Block, Inline } from './markdown';

/** Builds a Word document from the parsed blocks, in the browser. */
export async function blocksToDocx(blocks: Block[], meta: { title: string; note?: string }): Promise<Blob> {
  const docx = await import('docx');
  const { AlignmentType, BorderStyle, Document, HeadingLevel, LevelFormat, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } = docx;

  const runs = (parts: Inline[], extra: { bold?: boolean } = {}) =>
    parts.map((p) => new TextRun({ text: p.text, bold: p.bold || extra.bold, italics: p.italic }));

  const headingLevel = { 1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3 } as const;
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [];
  let listInstance = 0;

  for (const block of blocks) {
    switch (block.type) {
      case 'heading':
        children.push(new Paragraph({ heading: headingLevel[block.level], children: runs(block.text) }));
        break;
      case 'paragraph':
        children.push(new Paragraph({ children: runs(block.text), spacing: { after: 160 } }));
        break;
      case 'bullets':
        for (const item of block.items) children.push(new Paragraph({ bullet: { level: 0 }, children: runs(item) }));
        break;
      case 'numbered':
        listInstance++;
        for (const item of block.items) {
          children.push(new Paragraph({ numbering: { reference: 'numbers', level: 0, instance: listInstance }, children: runs(item) }));
        }
        break;
      case 'table': {
        const columns = Math.max(block.header.length, ...block.rows.map((r) => r.length));
        const row = (cells: Inline[][], header: boolean) =>
          new TableRow({
            tableHeader: header,
            children: Array.from({ length: columns }, (_, i) =>
              new TableCell({
                borders: { top: border, bottom: border, left: border, right: border },
                shading: header ? { fill: 'EEF2F7' } : undefined,
                children: [new Paragraph({ children: runs(cells[i] ?? [], { bold: header }) })],
              }),
            ),
          });
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [row(block.header, true), ...block.rows.map((r) => row(r, false))],
          }),
          new Paragraph({ children: [] }),
        );
        break;
      }
    }
  }

  if (meta.note) {
    children.push(new Paragraph({ spacing: { before: 400 }, children: [new TextRun({ text: meta.note, italics: true, size: 18, color: '808080' })] }));
  }

  const document = new Document({
    title: meta.title,
    creator: 'Eazitool',
    styles: {
      default: { document: { run: { font: 'Calibri', size: 22 } } },
    },
    numbering: {
      config: [
        {
          reference: 'numbers',
          levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }],
        },
      ],
    },
    sections: [{ children }],
  });
  return Packer.toBlob(document);
}
