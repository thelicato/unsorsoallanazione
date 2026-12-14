import { listen } from './listening.js';
import { createMatcher, tokenize } from './rules.js';

const byId = (id) => document.getElementById(id);
const control = byId('control');
const status = byId('status').lastElementChild;
const transcript = byId('transcript');
const start = byId('start');
const demo = byId('demo');
const sources = byId('sources');
const help = byId('help');
const error = byId('error');
const rulesList = byId('rules');
const add = byId('add');
const history = byId('history');
const toast = byId('toast');
const dialog = byId('rule-dialog');
const form = byId('rule-form');
const phraseInput = byId('phrase');
const drinkInput = byId('drink');
const formError = byId('form-error');
const deleteButton = byId('delete');

const ruleStorage = 'mattarellum.rules';
const sourceStorage = 'mattarellum.source';
const examples = [
  { id: 'peace', phrase: 'Pace', drink: '1 sorso' },
  { id: 'italy', phrase: 'Italia', drink: '2 sorsi' },
  { id: 'young', phrase: 'Giovani', drink: 'Un brindisi' },
];
const hints = {
  microphone: 'Consenti l’accesso al microfono e avvicina il dispositivo alla TV.',
  device: 'Scegli la scheda del discorso e attiva la condivisione dell’audio.',
};
const messages = {
  'missing-model': 'Manca il modello italiano. Esegui npm run setup:model e riprova.',
  'model-error': 'Il modello italiano non è stato caricato o si è interrotto. Riprova.',
  'missing-device-api': 'Questo browser non offre la condivisione audio. Prova Chrome o Edge su computer oppure usa la sorgente esterna.',
  'missing-microphone-api': 'Il microfono non è disponibile. Apri Mattarellum in un browser compatibile tramite localhost.',
  'missing-audio-track': 'La sorgente selezionata non condivide l’audio. Seleziona una scheda e spunta «Condividi audio».',
  'source-ended': 'La sorgente audio è stata scollegata o la condivisione è terminata.',
  'processing-error': 'L’elaborazione dell’audio si è interrotta. Riprova.',
  NotAllowedError: 'Permesso audio negato o condivisione annullata. Puoi riprovare.',
  NotFoundError: 'Nessuna sorgente audio disponibile.',
  NotReadableError: 'La sorgente audio non è accessibile. Controlla i permessi di sistema e riprova.',
};
const clock = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const bars = Array.from({ length: 41 }, () => document.createElement('i'));
byId('wave').append(...bars);

let rules = loadRules();
let mode = 'idle';
let session;
let demoTimer;
let toastTimer;
let hitCount = 0;
let editId;
let waveFrame = 0;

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
  waveFrame += 1;
  bars.forEach((bar, index) => {
    const envelope = Math.sin((index / bars.length) * Math.PI) ** 2;
    const texture = .3 + .7 * Math.abs(Math.sin(index * 2.17 + waveFrame * .65));
    const height = .08 + envelope * (.13 + level * texture * .78);
    bar.style.transform = 'scaleY(' + height + ')';
  });
}

function selectedSource() {
  return sources.querySelector('input:checked').value;
}

function showError(message) {
  error.textContent = message;
  error.hidden = !message;
}

function renderRules() {
  byId('rule-count').textContent = rules.length === 1 ? '1 regola' : rules.length + ' regole';
  const items = rules.map((rule, index) => {
    const item = element('li', 'rule');
    item.dataset.id = rule.id;
    const marker = element('span', 'rule-mark', ['✦', '✧', '✷'][index % 3]);
    marker.setAttribute('aria-hidden', 'true');
    const copy = element('div');
    copy.append(element('div', 'rule-word', rule.phrase), element('p', 'rule-drink', rule.drink));
    const edit = element('button', 'edit', '✎');
    edit.type = 'button';
    edit.disabled = mode !== 'idle';
    edit.setAttribute('aria-label', 'Modifica ' + rule.phrase);
    edit.addEventListener('click', () => openRule(rule));
    item.append(marker, copy, edit);
    return item;
  });
  rulesList.replaceChildren(...items);
  if (!items.length) rulesList.append(element('li', 'empty', 'Aggiungi una parola per iniziare.'));
}

function openRule(rule) {
  editId = rule?.id;
  byId('form-title').textContent = rule ? 'Modifica parola' : 'Aggiungi parola';
  phraseInput.value = rule?.phrase ?? '';
  drinkInput.value = rule?.drink ?? '';
  formError.hidden = true;
  deleteButton.hidden = !rule;
  dialog.showModal();
  phraseInput.focus();
}

function saveRules() {
  persist(ruleStorage, JSON.stringify(rules));
  dialog.close();
  renderRules();
}

function celebrate(hits, isDemo) {
  if (!hits.length) return;
  const stamp = new Date();
  const card = element('div', 'toast-card');
  card.append(element('p', 'toast-title', isDemo ? 'Brindisi di prova!' : 'Si brinda!'));
  const lines = element('div', 'toast-lines');

  for (const { rule, count } of hits) {
    const phrase = '«' + rule.phrase + '»';
    const drink = rule.drink + (count > 1 ? ' × ' + count : '');
    lines.append(element('p', '', drink + ' · ' + phrase));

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

  for (const symbol of ['✦', '✧']) {
    const spark = element('span', 'toast-spark', symbol);
    spark.setAttribute('aria-hidden', 'true');
    card.append(spark);
  }
  card.append(lines);
  toast.replaceChildren(card);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.replaceChildren(), 4500);

  byId('hit-count').textContent = hitCount;
  byId('history-empty').hidden = true;
  byId('clear').hidden = false;
}

function displayText(text) {
  const words = text.trim().split(/\s+/u);
  transcript.textContent = (words.length > 22 ? '… ' : '') + words.slice(-22).join(' ');
}

function handleResult(match, text, final, isDemo = false) {
  if (text.trim()) displayText(text);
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
    showError('Aggiungi almeno una parola d’ordine prima di avviare l’ascolto.');
    add.focus();
    return;
  }

  showError('');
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
  const source = selectedSource();
  help.textContent = hints[source];
  persist(sourceStorage, source);
});
add.addEventListener('click', () => openRule());
byId('close').addEventListener('click', () => dialog.close());
deleteButton.addEventListener('click', () => {
  rules = rules.filter((rule) => rule.id !== editId);
  saveRules();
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
  saveRules();
});
byId('clear').addEventListener('click', () => {
  history.replaceChildren();
  hitCount = 0;
  byId('hit-count').textContent = '0';
  byId('history-empty').hidden = false;
  byId('clear').hidden = true;
});

const preferredSource = read(sourceStorage);
if (Object.hasOwn(hints, preferredSource)) {
  sources.querySelector('input[value="' + preferredSource + '"]').checked = true;
}
help.textContent = hints[selectedSource()];
renderRules();
setMode('idle', 'In pausa');
