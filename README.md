# Bruma

Bruma is a local-first Chrome extension for collecting browser diagnostic evidence. It provides an Inspector in the Chrome side panel without a server or DevStack dependency.

## Install on Chrome / Chromebook

1. Open this repository's Actions tab and download the `bruma-extension` artifact from a successful Bruma CI run.
2. Unzip the downloaded artifact, then unzip the extension ZIP into a separate directory.
3. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select the directory containing `manifest.json`.
4. Pin Bruma, open a website, and click the toolbar icon.

Managed Chromebooks may prohibit Developer mode or unpacked extensions.

## Inspector

Create a session, capture the current page using the side panel, then export a ZIP. Captures include a sanitized representation of visible top-level DOM, text and metadata. The data is stored in IndexedDB locally. The ZIP has a versioned manifest and individual capture folders.

Bruma does not collect cookies, storage, input values, scripts, site requests, or screenshots. It does not transmit evidence. Clicking Bruma's toolbar icon grants temporary access only to the current website; navigate to another origin or tab and click the icon again. Restricted pages are unsupported.

**Review before sharing:** visible text, titles and URL paths may still contain personal information. Sanitization removes executable markup, hidden subtrees, live URLs, form controls, editable elements, and query strings/fragments; it is not a comprehensive PII detector. Captures may omit content in frames, shadow DOM, canvas, virtualized lists or hidden sections and have explicit size limits.

## Development

Requires Node 24 and npm.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run package
```

Load the `dist/` folder as an unpacked extension. The package command produces `artifacts/bruma-0.1.0.zip`.

## Milestones

- M0 — Foundation: TypeScript, Vite, Pico CSS, Manifest V3, unit and extension smoke tests, CI and ZIP packaging.
- M1 — Inspector: local sessions, explicit capture, sanitized DOM/text, metadata, and evidence export.
- Later — site adapters, multiple listing/preview/detail recognizers, and evidence-based extraction. No automated collection in M1.

MIT License.
