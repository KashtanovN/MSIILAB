'use strict';
const form = document.getElementById('controls');
for (const [key, value] of Object.entries(GA.base))
  form.elements[key].value = value;

const fmt = x => x.toLocaleString('ru-RU', {
  minimumFractionDigits: 8, maximumFractionDigits: 8
});
function table(headers, rows) {
  const el = document.createElement('table');
  const head = el.createTHead().insertRow();
  for (const title of headers) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = title;
    head.append(cell);
  }
  const body = el.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = value;
  }
  return el;
}

function calculate() {
  const error = document.getElementById('error');
  const out = document.getElementById('result');
  error.textContent = '';
  out.replaceChildren();
  try {
    const p = {};
    for (const key of Object.keys(GA.base))
      p[key] = form.elements[key].valueAsNumber;
    const rows = Array.from(form.elements.mode.value, mode => {
      const r = GA.solve(mode, p);
      return [mode === 'A' ? 'А — целое' : 'Б — вещественное',
              ...[r.x, r.y, r.xStar, r.fitness, r.error].map(fmt)];
    });
    out.append(table(['Кодирование', 'x', 'y(x)', 'x*', 'S', 'ε'], rows));
  } catch (e) { error.textContent = e.message; }
}
form.addEventListener('submit', e => { e.preventDefault(); calculate(); });
form.addEventListener('input', () => {
  document.getElementById('result').replaceChildren();
  document.getElementById('error').textContent = '';
});
document.getElementById('series').addEventListener('click', () => {
  const runs = GA.series();
  const rows = runs.map(({p, A, B}, i) => [
    i + 1, p.n, p.g, p.k, p.m, p.pc, p.pm,
    ...[A.x, A.y, A.error, B.x, B.y, B.error].map(fmt)
  ]);
  const means = ['A', 'B'].map(mode =>
    fmt(runs.reduce((s, run) => s + run[mode].error, 0) / runs.length));
  const summary = document.createElement('p');
  summary.className = 'summary';
  summary.textContent = 'Средняя абсолютная погрешность. А — ' +
                        means[0] + ', Б — ' + means[1] + '.';
  document.getElementById('experiments').replaceChildren(table(
    ['№', 'N', 'G', 'k', 'm', 'Pc, %', 'Pm, %', 'x (А)', 'y (А)', 'ε (А)',
     'x (Б)', 'y (Б)', 'ε (Б)'], rows), summary);
});
calculate();
