import { Document, Packer, Paragraph } from 'docx';
import { describe, expect, it } from 'vitest';
import { checkDocx } from './check-docx';
import { docxFileName } from './names';

describe('checkDocx', () => {
  it('recognises a real .docx by its contents, whatever its name', async () => {
    const buffer = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Hello')] }] }));
    expect(checkDocx(new Uint8Array(buffer), 'letter.docx')).toBe('docx');
    expect(checkDocx(new Uint8Array(buffer), 'no-extension')).toBe('docx');
  });

  it('turns away PDFs, old .doc files and other ZIPs with a reason', () => {
    expect(checkDocx(new TextEncoder().encode('%PDF-1.7 ...'), 'cv.docx')).toBe('pdf');
    expect(checkDocx(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]), 'old.doc')).toBe('doc');
    expect(checkDocx(new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode('xl/workbook.xml')]), 'sheet.xlsx')).toBe('other');
    expect(checkDocx(new TextEncoder().encode('hello'), 'notes.doc')).toBe('doc');
    expect(checkDocx(new Uint8Array(), 'empty.docx')).toBe('other');
  });
});

describe('docxFileName', () => {
  it('keeps one .docx ending and removes characters file systems reject', () => {
    expect(docxFileName('Offer letter.docx')).toBe('Offer letter.docx');
    expect(docxFileName('Offer letter')).toBe('Offer letter.docx');
    expect(docxFileName('Q1: report / final?.DOC')).toBe('Q1 report final .docx'.replace(' .docx', '.docx'));
    expect(docxFileName('   ')).toBe('Document.docx');
    expect(docxFileName('a'.repeat(300)).length).toBe(125);
  });
});
