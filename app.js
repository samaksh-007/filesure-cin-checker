import { MAX_IDS, checkBatch, linesOf, resultsCsv } from './checker.js';

const EXAMPLES = [
  'L17110MH1973PLC019786',
  'U62013MH2023PTC411571',
  'AAA-1234',
  'U62013ZZ2099XYZ12X456',
].join('\n');
const PAGE_SIZE = 25;
const byId = id => document.getElementById(id);
const input = byId('identifiers');
const filters = [...document.querySelectorAll('[data-filter]')];
let batch = [];
let filter = 'all';
let page = 1;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function setError(message = '') {
  const error = byId('input-error');
  error.textContent = message;
  error.hidden = !message;
  input.setAttribute('aria-invalid', String(Boolean(message)));
}

function updateEditor() {
  const count = linesOf(input.value).length;
  const excess = count - MAX_IDS;
  byId('line-count').textContent = count + ' / ' + MAX_IDS + ' entries';
  byId('line-count').classList.toggle('limit', count > MAX_IDS);
  byId('clear').disabled = !input.value;
  setError(excess > 0 ? 'Remove ' + excess + (excess === 1 ? ' entry' : ' entries') +
    ' or check the list in smaller batches.' : '');
}

function showEmpty(title, detail) {
  byId('empty-title').textContent = title;
  byId('empty-detail').textContent = detail;
  byId('empty').hidden = false;
  byId('result-body').hidden = true;
  byId('export').hidden = true;
}

function field(label, text, className) {
  const cell = element('td', text, className);
  cell.setAttribute('role', 'cell');
  cell.dataset.label = label;
  return cell;
}

function rowFor(row) {
  const tr = element('tr');
  tr.setAttribute('role', 'row');
  const id = field('Identifier', '', 'identifier-cell');
  id.append(
    element('code', row.normalized),
    element('span', 'Line ' + row.line, 'row-meta'),
  );
  if (row.normalized !== row.value) id.append(element('span', 'Capitalized', 'row-meta'));
  const status = field('Status', '');
  status.append(element('span', row.valid ? 'Valid format' : 'Needs correction',
    row.valid ? 'status valid' : 'status invalid'));
  tr.append(id, status);

  if (!row.valid) {
    const cell = field('Issues', '', 'issue-cell');
    cell.colSpan = 4;
    const issues = element('ul', '', 'issues');
    for (const error of row.errors) issues.append(element('li', error));
    cell.append(issues);
    tr.append(cell);
    return tr;
  }

  const entity = field('Entity & listing', '');
  entity.append(element('span', row.kind, 'entity-kind'),
    element('span', row.listing ?? 'Listing not applicable', 'row-meta'));
  tr.append(entity,
    field('State / UT', row.state ?? 'Not encoded', row.state ? '' : 'not-encoded'),
    field('Year', row.year ?? 'Not encoded', row.year ? 'year' : 'not-encoded'),
    field('Company type', row.type));
  return tr;
}

function renderResults() {
  let visible = batch;
  if (filter === 'valid') visible = batch.filter(row => row.valid);
  if (filter === 'invalid') visible = batch.filter(row => !row.valid);
  for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));

  const valid = batch.filter(row => row.valid).length;
  const times = [
    [batch.length, 'checked', ''],
    [valid, 'valid format', 'valid-text'],
    [batch.length - valid, 'need correction', 'invalid-text'],
  ];
  byId('summary').replaceChildren(...times.map(([count, text, css]) => {
    const box = element('div', '', 'stat ' + css);
    box.append(element('strong', String(count)), element('span', text));
    return box;
  }));

  const offset = (page - 1) * PAGE_SIZE;
  byId('rows').replaceChildren(...visible.slice(offset, offset + PAGE_SIZE).map(rowFor));
  byId('no-results').hidden = visible.length > 0;
  byId('table-wrap').hidden = visible.length === 0;
  byId('pagination').hidden = visible.length <= PAGE_SIZE;
  byId('previous').disabled = page <= 1;
  byId('next').disabled = offset + PAGE_SIZE >= visible.length;
  byId('page-label').textContent = (offset + 1) + '–' + Math.min(offset + PAGE_SIZE, visible.length) + ' of ' + visible.length;
  byId('empty').hidden = true;
  byId('result-body').hidden = false;
  byId('export').hidden = false;
}

function runCheck() {
  const result = checkBatch(input.value);
  updateEditor();
  if (!result.count || result.overLimit) {
    if (!result.count) setError('Paste at least one CIN or LLPIN to check.');
    input.focus();
    return;
  }
  batch = result.rows;
  filter = 'all';
  page = 1;
  renderResults();
  byId('results-title').focus({ preventScroll: true });
  if (matchMedia('(max-width: 820px)').matches) byId('results-title').scrollIntoView({ block: 'start' });
}

byId('check-form').addEventListener('submit', event => {
  event.preventDefault();
  runCheck();
});
input.addEventListener('input', () => {
  if (batch.length) {
    batch = [];
    showEmpty('Ready to recheck', 'You changed the list. Check it again to update your results.');
  }
  updateEditor();
});
byId('examples').addEventListener('click', () => {
  input.value = EXAMPLES;
  runCheck();
});
byId('clear').addEventListener('click', () => {
  input.value = '';
  batch = [];
  updateEditor();
  showEmpty('Ready to check', 'Paste a list or try the examples to see decoded identifiers and line-by-line corrections here.');
  input.focus();
});
for (const button of filters) {
  button.addEventListener('click', () => {
    filter = button.dataset.filter;
    page = 1;
    renderResults();
  });
}
byId('previous').addEventListener('click', () => { page--; renderResults(); });
byId('next').addEventListener('click', () => { page++; renderResults(); });
byId('export').addEventListener('click', () => {
  const uri = URL.createObjectURL(new Blob(['\uFEFF', resultsCsv(batch)], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = uri;
  anchor.download = 'registry-desk-results.csv';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(uri), 1000);
});
document.querySelector('.masthead-link').addEventListener('click', () => { byId('format').open = true; });
if (location.hash === '#format') byId('format').open = true;
updateEditor();
