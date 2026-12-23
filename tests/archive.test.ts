import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { buildArchive } from '../src/archive';
import { createSession, type Capture } from '../src/model';

describe('evidence archive', () => {
  it('records a versioned manifest and keeps capture payloads separate', () => {
    const session = createSession('  Listing  ');
    const capture: Capture = {
      id: 'capture-1', sessionId: session.id, url: 'https://example.com/jobs',
      title: 'Jobs', capturedAt: '2026-01-01T00:00:00Z',
      html: '<html><body>Jobs</body></html>', text: 'Jobs', truncated: false,
    };
    const files = unzipSync(buildArchive(session, [capture]));
    const manifest = JSON.parse(strFromU8(files['manifest.json']));
    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.session.name).toBe('Listing');
    expect(manifest.captures[0]).not.toHaveProperty('html');
    expect(strFromU8(files['captures/001/visible.txt'])).toBe('Jobs');
    expect(strFromU8(files['captures/001/page.html'])).toBe(capture.html);
  });

  it('supports empty sessions and preserves the manifest', () => {
    const session = createSession('');
    const files = unzipSync(buildArchive(session, []));
    expect(JSON.parse(strFromU8(files['manifest.json'])).captures).toEqual([]);
  });
});
