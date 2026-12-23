import '@picocss/pico/css/pico.min.css';
import './sidepanel.css';
import { db, removeSession } from './db';
import { createSession, type Capture, type Session } from './model';
import { captureVisiblePage } from './capture';
import { buildArchive } from './archive';

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error('Missing element: ' + id);
  return found as T;
}

const form = element<HTMLFormElement>('create-session');
const nameInput = element<HTMLInputElement>('session-name');
const select = element<HTMLSelectElement>('session-select');
const captureButton = element<HTMLButtonElement>('capture');
const exportButton = element<HTMLButtonElement>('export');
const deleteButton = element<HTMLButtonElement>('delete');
const list = element<HTMLUListElement>('captures');
const feedback = element<HTMLParagraphElement>('feedback');
let busy = false;
let activeSession: Session | undefined;
let captures: Capture[] = [];

function message(value: string) { feedback.textContent = value; }
function updateButtons() {
  captureButton.disabled = busy || !activeSession;
  exportButton.disabled = busy || !activeSession || captures.length === 0;
  deleteButton.disabled = busy || !activeSession;
  select.disabled = busy;
  nameInput.disabled = busy;
  const createButton = form.querySelector('button');
  if (createButton) createButton.disabled = busy;
}

async function render(preferredId = select.value) {
  const sessions = await db.sessions.orderBy('createdAt').reverse().toArray();
  activeSession = sessions.find(session => session.id === preferredId) ?? sessions[0];
  select.replaceChildren();
  if (!sessions.length) select.add(new Option('No sessions yet', ''));
  for (const session of sessions) select.add(new Option(session.name, session.id));
  select.value = activeSession?.id ?? '';
  captures = activeSession ? await db.captures.where('sessionId').equals(activeSession.id).toArray() : [];
  captures.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  list.replaceChildren();
  if (!captures.length) {
    const empty = document.createElement('li');
    empty.textContent = 'No captures in this session.';
    list.append(empty);
  }
  for (const capture of captures) {
    const item = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = capture.title || 'Untitled page';
    const url = document.createElement('small');
    url.textContent = capture.url;
    const date = document.createElement('small');
    date.textContent = new Date(capture.capturedAt).toLocaleString() + (capture.truncated ? ' · Truncated' : '');
    item.append(title, url, date);
    list.append(item);
  }
  updateButtons();
}

async function run(action: () => Promise<void>) {
  if (busy) return;
  busy = true;
  updateButtons();
  try {
    await action();
  } catch (error) {
    message(error instanceof Error ? error.message : String(error));
  } finally {
    busy = false;
    updateButtons();
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  void run(async () => {
    const session = createSession(nameInput.value);
    await db.sessions.add(session);
    nameInput.value = '';
    await render(session.id);
    message('Session created.');
  });
});

select.addEventListener('change', () => void run(async () => { await render(); message(''); }));

captureButton.addEventListener('click', () => void run(async () => {
  const session = activeSession;
  if (!session) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) throw new Error('No active tab found.');
  let snapshot;
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: captureVisiblePage,
    });
    snapshot = result?.result;
  } catch {
    throw new Error('Cannot capture this tab. Open a website and click the Bruma toolbar icon to grant access. Restricted browser pages cannot be captured.');
  }
  if (!snapshot?.url) throw new Error('Only HTTP and HTTPS websites are supported.');
  await db.captures.add({ ...snapshot, id: crypto.randomUUID(), sessionId: session.id });
  await render(session.id);
  message(snapshot.truncated ? 'Capture saved (size limit reached).' : 'Capture saved.');
}));

exportButton.addEventListener('click', () => void run(async () => {
  const session = activeSession;
  if (!session) return;
  const archive = buildArchive(session, captures);
  const blob = new Blob([new Uint8Array(archive)], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'bruma-' + session.id + '.zip';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  message('ZIP prepared. Review the files before sharing.');
}));

deleteButton.addEventListener('click', () => {
  const session = activeSession;
  if (!session || !confirm('Delete this session and all its captures from this device?')) return;
  void run(async () => {
    await removeSession(session.id);
    await render('');
    message('Session deleted.');
  });
});

void run(() => render());
