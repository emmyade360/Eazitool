export type DocxCheck = 'docx' | 'pdf' | 'doc' | 'other';

/** First bytes of an old binary Word file (OLE compound document). */
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

/**
 * Identifies a file by its content, not its name, because phones often send
 * an empty or wrong MIME type. A .docx is a ZIP whose entries include
 * word/document.xml; the entry names are stored uncompressed in the ZIP
 * headers, so a plain byte search finds them.
 */
export function checkDocx(bytes: Uint8Array, name = ''): DocxCheck {
  if (bytes.length >= 5 && String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-') return 'pdf';
  if (OLE.every((b, i) => bytes[i] === b)) return 'doc';
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (isZip && containsAscii(bytes, 'word/document.xml')) return 'docx';
  if (/\.doc$/i.test(name)) return 'doc';
  return 'other';
}

function containsAscii(bytes: Uint8Array, text: string): boolean {
  const needle = Array.from(text, (c) => c.charCodeAt(0));
  const first = needle[0];
  const last = bytes.length - needle.length;
  outer: for (let i = 0; i <= last; i++) {
    if (bytes[i] !== first) continue;
    for (let j = 1; j < needle.length; j++) {
      if (bytes[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}
