import { listen, loadModel } from './listening.js';
import { createMatcher, tokenize } from './rules.js';
import { playChime, prepareChime } from './chime.js';

const byId = (id) => document.getElementById(id);
const control = byId('control');
const status = byId('status').lastElementChild;
const transcript = byId('transcript');
const start = byId('start');
const demo = byId('demo');
const sources = byId('sources');
const help = byId('help');
const error = byId('error');
const rulesPanel = byId('rules-panel');
const rulesSearch = byId('rules-search');
const rulesList = byId('rules');
const add = byId('add');
const history = byId('history');
const historyScroll = byId('history-scroll');
const updateRulesScroll = attachScrollbar(rulesList, byId('rules-rail'));
const updateHistoryScroll = attachScrollbar(history, byId('history-rail'));
const celebration = byId('celebration');
const celebrationContent = byId('celebration-content');
const celebrationClose = byId('close-celebration');
const confetti = byId('confetti');
const sound = byId('sound');
const dialog = byId('rule-dialog');
const form = byId('rule-form');
const phraseInput = byId('phrase');
const drinkInput = byId('drink');
const formError = byId('form-error');
const deleteDialog = byId('delete-dialog');

// Keep the original keys so saved rules and preferences survive the rename.
const ruleStorage = 'mattarellum.rules';
const sourceStorage = 'mattarellum.source';
const soundStorage = 'mattarellum.sound';
const examples = [
  { id: 'peace', phrase: 'Pace', drink: '1 sorso' },
  { id: 'italy', phrase: 'Italia', drink: '2 sorsi' },
  { id: 'young', phrase: 'Giovani', drink: 'Un brindisi' },
];
const hints = {
  microphone: '',
  device: 'Seleziona la scheda del discorso e spunta «Condividi audio».',
};
const messages = {
  'missing-model': 'Manca il modello italiano. Esegui npm run setup:model e riprova.',
  'model-error': 'Il modello italiano non è stato caricato o si è interrotto. Riprova.',
  'missing-device-api': 'Questo browser non offre la condivisione audio. Prova Chrome o Edge su computer oppure usa la sorgente esterna.',
  'missing-microphone-api': 'Il microfono non è disponibile. Apri Un sorso alla nazione in un browser compatibile tramite localhost.',
  'missing-audio-track': 'La sorgente selezionata non condivide l’audio. Seleziona una scheda e spunta «Condividi audio».',
  'source-ended': 'La sorgente audio è stata scollegata o la condivisione è terminata.',
  'processing-error': 'L’elaborazione dell’audio si è interrotta. Riprova.',
  NotAllowedError: 'Permesso audio negato o condivisione annullata. Puoi riprovare.',
  NotFoundError: 'Nessuna sorgente audio disponibile.',
  NotReadableError: 'La sorgente audio non è accessibile. Controlla i permessi di sistema e riprova.',
};
const clock = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const celebrationColors = [
  'var(--pink)', 'var(--mint)', 'var(--purple)', '#ffe180', '#a9ddff', '#ffa99c',
  '#d8ef93', '#ffcc89', '#eabaf6', '#89e4dc', '#ffabc8', '#b6c4ff',
];
const bars = Array.from({ length: 41 }, () => document.createElement('i'));
const waveEnvelope = bars.map((_, index) => Math.sin((index / bars.length) * Math.PI) ** 2);
byId('wave').append(...bars);

let rules = loadRules();
let mode = 'idle';
let session;
let demoTimer;
let celebrationTimer;
const visibleHits = new Map();
let soundEnabled = read(soundStorage) !== 'off';
let hitCount = 0;
let editId;
let deleteId;
let waveFrame = 0;
let lastWavePaint = -Infinity;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function persist(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    showError('Il browser non consente di salvare le impostazioni. Potrai usarle fino alla chiusura della pagina.');
  }
}

function loadRules() {
  try {
    const saved = JSON.parse(read(ruleStorage));
    if (Array.isArray(saved)) {
      return saved.filter((rule) => typeof rule?.id === 'string'
        && typeof rule.phrase === 'string' && tokenize(rule.phrase).length
        && typeof rule.drink === 'string' && rule.drink.trim());
    }
  } catch {
    return examples;
  }
  return examples;
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function setMode(next, label) {
  mode = next;
  control.dataset.mode = mode;
  status.textContent = label;
  sources.disabled = mode !== 'idle';
  add.disabled = mode !== 'idle';
  rulesList.querySelectorAll('button').forEach((button) => { button.disabled = mode !== 'idle'; });
  start.disabled = mode === 'demo' || mode === 'stopping';
  start.lastElementChild.textContent = {
    idle: 'Avvia ascolto',
    demo: 'Avvia ascolto',
    loading: 'Annulla',
    live: 'Ferma ascolto',
    stopping: 'Chiusura…',
  }[mode];
  demo.disabled = !['idle', 'demo'].includes(mode);
  demo.textContent = mode === 'demo' ? 'Ferma demo' : 'Prova la demo';
  if (mode === 'idle') paintWave();
}

function paintWave(level = 0) {
  const now = performance.now();
  if (mode !== 'idle' && now - lastWavePaint < 50) return;
  lastWavePaint = now;
  waveFrame += 1;
  bars.forEach((bar, index) => {
    const texture = .3 + .7 * Math.abs(Math.sin(index * 2.17 + waveFrame * .65));
    const height = .08 + waveEnvelope[index] * (.13 + level * texture * .78);
    bar.style.transform = 'scaleY(' + height + ')';
  });
}

function selectedSource() {
  return sources.querySelector('input:checked').value;
}

function updateSourceHint() {
  const hint = hints[selectedSource()];
  help.textContent = hint;
  help.hidden = !hint;
}

function showError(message) {
  error.textContent = message;
  error.hidden = !message;
}

function attachScrollbar(list, rail) {
  const thumb = rail.firstElementChild;
  let grabPoint = .5;

  function update() {
    const { scrollTop, scrollHeight, clientHeight } = list;
    const maxScroll = scrollHeight - clientHeight;
    rail.hidden = maxScroll <= 0;
    if (rail.hidden) return;

    const height = Math.min(clientHeight, Math.max(28, clientHeight ** 2 / scrollHeight));
    const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
    thumb.style.height = height + 'px';
    thumb.style.transform = 'translateY(' + progress * (clientHeight - height) + 'px)';
  }

  function moveThumb(event) {
    if (!rail.hasPointerCapture(event.pointerId)) return;
    const track = rail.getBoundingClientRect();
    const thumbHeight = thumb.getBoundingClientRect().height;
    const travel = track.height - thumbHeight;
    if (travel <= 0) return;

    const offset = event.clientY - track.top - thumbHeight * grabPoint;
    list.scrollTop = offset / travel * (list.scrollHeight - list.clientHeight);
  }

  list.addEventListener('scroll', update, { passive: true });
  rail.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    const bounds = thumb.getBoundingClientRect();
    grabPoint = event.target === thumb ? (event.clientY - bounds.top) / bounds.height : .5;
    rail.setPointerCapture(event.pointerId);
    moveThumb(event);
  });
  rail.addEventListener('pointermove', moveThumb);
  new ResizeObserver(update).observe(list);
  return update;
}

function ruleAction(icon, label, action) {
  const button = element('button', 'rule-action');
  button.type = 'button';
  button.disabled = mode !== 'idle';
  button.title = label;
  button.setAttribute('aria-label', label);
  const glyph = element('span', 'rule-icon icon-' + icon);
  glyph.setAttribute('aria-hidden', 'true');
  button.append(glyph);
  button.addEventListener('click', action);
  return button;
}

function renderRules() {
  const query = tokenize(rulesSearch.value).join(' ');
  const filtered = query ? rules.filter(({ phrase, drink }) =>
    tokenize(phrase).join(' ').includes(query) || tokenize(drink).join(' ').includes(query)
  ) : rules;
  const items = filtered.map((rule) => {
    const item = element('li', 'rule');
    item.dataset.id = rule.id;
    const copy = element('div');
    copy.append(element('div', 'rule-word', rule.phrase), element('p', 'rule-drink', rule.drink));
    const actions = element('div', 'rule-actions');
    actions.append(
      ruleAction('edit', 'Modifica ' + rule.phrase, () => openRule(rule)),
      ruleAction('trash', 'Elimina ' + rule.phrase, () => {
        deleteId = rule.id;
        byId('delete-message').textContent = 'Vuoi eliminare «' + rule.phrase + '»?';
        deleteDialog.showModal();
      }),
    );
    item.append(copy, actions);
    return item;
  });
  rulesList.replaceChildren(...items);
  if (!items.length) {
    const message = rules.length ? 'Nessun risultato.' : 'Aggiungi una parola per iniziare.';
    rulesList.append(element('li', 'empty', message));
  }
  updateRulesScroll();
}

function openRule(rule) {
  editId = rule?.id;
  byId('form-title').textContent = rule ? 'Modifica parola' : 'Aggiungi parola';
  phraseInput.value = rule?.phrase ?? '';
  drinkInput.value = rule?.drink ?? '';
  formError.hidden = true;
  dialog.showModal();
  phraseInput.focus();
}

function saveRules() {
  persist(ruleStorage, JSON.stringify(rules));
  renderRules();
}

function closeCelebration() {
  clearTimeout(celebrationTimer);
  if (celebration.open) celebration.close();
}

function showCelebration(hits, isDemo) {
  if (!celebration.open) visibleHits.clear();
  for (const { rule, count } of hits) {
    const previous = visibleHits.get(rule.id)?.count ?? 0;
    visibleHits.set(rule.id, { rule, count: previous + count });
  }

  const cards = Array.from(visibleHits.values(), ({ rule, count }) => {
    const drink = rule.drink + (count > 1 ? ' × ' + count : '');
    const card = element('div', 'celebration-hit');
    const index = rules.findIndex(({ id }) => id === rule.id);
    const hue = (index * 137.508) % 360;
    const lightness = 77 + (index % 3) * 5;
    card.style.setProperty('--card-color', celebrationColors[index] ?? `hsl(${hue} 76% ${lightness}%)`);
    card.toggleAttribute('data-demo', isDemo);
    card.toggleAttribute('data-long', drink.length > 23);
    card.append(
      element('p', 'celebration-drink', drink),
      element('p', 'celebration-phrase', (isDemo ? 'Demo · ' : '') + '«' + rule.phrase + '»'),
    );
    return card;
  });
  celebrationContent.toggleAttribute('data-multiple', cards.length > 1);
  celebrationContent.style.setProperty('--rows', Math.ceil(cards.length / 2));
  celebrationContent.replaceChildren(...cards);
  if (!celebration.open) celebration.showModal();
  if (celebrationContent.scrollHeight > celebrationContent.clientHeight) {
    celebrationContent.scrollTop = celebrationContent.scrollHeight;
  }
  if (soundEnabled) playChime();

  const pieces = Array.from({ length: 20 }, (_, index) => {
    const piece = element('i');
    piece.style.setProperty('--x', (index * 5 + Math.random() * 4) + '%');
    piece.style.setProperty('--delay', (Math.random() * 280) + 'ms');
    piece.style.setProperty('--drift', (Math.random() * 160 - 80) + 'px');
    return piece;
  });
  confetti.replaceChildren(...pieces);
  clearTimeout(celebrationTimer);
  celebrationTimer = setTimeout(closeCelebration, 3400);
}

function celebrate(hits, isDemo) {
  if (!hits.length) return;
  showCelebration(hits, isDemo);
  const stamp = new Date();

  for (const { rule, count } of hits) {
    const phrase = '«' + rule.phrase + '»';
    const drink = rule.drink + (count > 1 ? ' × ' + count : '');

    const item = element('li', 'hit');
    const time = element('time', '', clock.format(stamp));
    time.dateTime = stamp.toISOString();
    const details = element('span');
    details.append(element('strong', '', phrase), ' · ' + drink + (isDemo ? ' · Demo' : ''));
    item.append(time, details);
    history.prepend(item);
    hitCount += count;

    const row = Array.from(rulesList.children).find((child) => child.dataset.id === rule.id);
    row?.removeAttribute('data-hit');
    if (row) requestAnimationFrame(() => row.setAttribute('data-hit', ''));
  }

  byId('hit-count').textContent = hitCount;
  byId('history-empty').hidden = true;
  byId('clear').hidden = false;
  historyScroll.hidden = false;
  updateHistoryScroll();
}

function displayText(text) {
  const words = text.trim().split(/\s+/u);
  const line = (words.length > 22 ? '… ' : '') + words.slice(-22).join(' ');
  if (transcript.textContent !== line) transcript.textContent = line;
}

function handleResult(match, text, final, isDemo = false) {
  if (text) displayText(text);
  celebrate(match(text, { final }), isDemo);
}

async function stopListening(active, message = '') {
  if (session !== active || mode === 'stopping') return;
  setMode('stopping', 'Chiusura');
  try {
    if (active.stop) {
      await active.stop();
    } else {
      active.controller.abort();
    }
  } finally {
    active.controller.abort();
    session = undefined;
    setMode('idle', 'In pausa');
    if (message) showError(message);
  }
}

async function startListening() {
  if (!rules.length) {
    showError('Aggiungi almeno una parola prima di avviare l’ascolto.');
    add.focus();
    return;
  }

  showError('');
  if (soundEnabled) prepareChime();
  transcript.textContent = 'In attesa della sorgente audio…';
  setMode('loading', 'In attesa');
  const controller = new AbortController();
  const active = { controller };
  session = active;
  const match = createMatcher(rules);
  try {
    active.stop = await listen(selectedSource(), {
      signal: controller.signal,
      onStage: () => {
        setMode('loading', 'Caricamento');
        transcript.textContent = 'Caricamento del modello italiano…';
      },
      onLevel: paintWave,
      onResult: (text, final) => {
        if (session === active) handleResult(match, text, final);
      },
      onEnd: (reason) => { void stopListening(active, messages[reason.code ?? 'source-ended']); },
    });
    if (session !== active) return;
    transcript.textContent = 'In attesa delle prime parole…';
    setMode('live', 'Dal vivo');
  } catch (issue) {
    if (session !== active) return;
    await stopListening(active, messages[issue.code ?? issue.name] ?? 'Impossibile avviare l’ascolto. Riprova.');
    transcript.textContent = 'La trascrizione comparirà qui';
  }
}

function stopDemo() {
  clearInterval(demoTimer);
  setMode('idle', 'In pausa');
}

function startDemo() {
  if (!rules.length) {
    showError('Aggiungi almeno una parola per provare la demo.');
    add.focus();
    return;
  }
  showError('');
  if (soundEnabled) prepareChime();
  const sample = rules.slice(0, 3);
  const match = createMatcher(rules);
  let frame = 0;
  setMode('demo', 'Demo');
  transcript.textContent = 'Simulazione del discorso…';
  demoTimer = setInterval(() => {
    paintWave(.45 + Math.sin(frame / 2) * .35);
    frame += 1;
    if (frame % 14 !== 0) return;
    const rule = sample[(frame / 14) - 1];
    if (rule) {
      handleResult(match, rule.phrase, true, true);
    } else {
      stopDemo();
    }
  }, 100);
}

start.addEventListener('click', () => {
  if (session) {
    if (mode === 'loading') transcript.textContent = 'La trascrizione comparirà qui';
    void stopListening(session);
  } else {
    void startListening();
  }
});
demo.addEventListener('click', () => { if (mode === 'demo') stopDemo(); else startDemo(); });
sources.addEventListener('change', () => {
  showError('');
  updateSourceHint();
  persist(sourceStorage, selectedSource());
});
sound.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  sound.setAttribute('aria-pressed', soundEnabled);
  persist(soundStorage, soundEnabled ? 'on' : 'off');
  if (soundEnabled) prepareChime();
});
celebrationClose.addEventListener('click', closeCelebration);
rulesSearch.addEventListener('input', () => {
  renderRules();
  rulesList.scrollTop = 0;
});
add.addEventListener('click', () => openRule());
byId('close').addEventListener('click', () => dialog.close());
byId('open-privacy').addEventListener('click', () => byId('privacy-dialog').showModal());
byId('confirm-delete').addEventListener('click', () => {
  rules = rules.filter((rule) => rule.id !== deleteId);
  deleteDialog.close();
  saveRules();
  rulesSearch.focus({ preventScroll: true });
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const phrase = phraseInput.value.trim();
  const drink = drinkInput.value.trim();
  const key = tokenize(phrase).join(' ');
  const duplicate = rules.some((rule) => rule.id !== editId && tokenize(rule.phrase).join(' ') === key);
  if (!key || !drink || duplicate) {
    formError.textContent = duplicate ? 'Questa parola o frase è già presente.' : 'Inserisci una parola e una bevuta.';
    formError.hidden = false;
    return;
  }

  const rule = { id: editId ?? crypto.randomUUID(), phrase, drink };
  rules = editId ? rules.map((item) => item.id === editId ? rule : item) : [...rules, rule];
  dialog.close();
  saveRules();
});
byId('clear').addEventListener('click', () => {
  history.replaceChildren();
  hitCount = 0;
  byId('hit-count').textContent = '0';
  byId('history-empty').hidden = false;
  byId('clear').hidden = true;
  historyScroll.hidden = true;
  updateHistoryScroll();
});

const preferredSource = read(sourceStorage);
if (Object.hasOwn(hints, preferredSource)) {
  sources.querySelector('input[value="' + preferredSource + '"]').checked = true;
}
updateSourceHint();
sound.setAttribute('aria-pressed', soundEnabled);
renderRules();
setMode('idle', 'In pausa');

function limitRulesHeight() {
  rulesPanel.style.maxHeight = control.getBoundingClientRect().height + 'px';
}

limitRulesHeight();
new ResizeObserver(limitRulesHeight).observe(control, { box: 'border-box' });

setTimeout(() => { void loadModel().catch(() => {}); }, 0);
