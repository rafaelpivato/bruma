import { strToU8, zipSync } from 'fflate';
import { SCHEMA_VERSION, type Capture, type Session } from './model';

export function buildArchive(session: Session, captures: readonly Capture[]): Uint8Array {
  const ordered = [...captures].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  const files: Record<string, Uint8Array> = {};
  const entries = ordered.map((capture, index) => {
    const directory = 'captures/' + String(index + 1).padStart(3, '0');
    const { html, text, ...metadata } = capture;
    files[directory + '/page.html'] = strToU8(html);
    files[directory + '/visible.txt'] = strToU8(text);
    files[directory + '/metadata.json'] = strToU8(JSON.stringify(metadata, null, 2));
    return { ...metadata, directory };
  });
  files['manifest.json'] = strToU8(JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    session,
    captures: entries,
  }, null, 2));
  files['README.txt'] = strToU8('Bruma diagnostic evidence. Captures reflect a sanitized DOM snapshot, not the original HTML source. Visible text and page paths may contain private information; review before sharing.\n');
  return zipSync(files, { level: 6 });
}
