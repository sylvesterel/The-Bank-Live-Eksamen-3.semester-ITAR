import { byId, el, send } from './dom.js';

const TYPES = { startDate: 'date', endDate: 'date', fee: 'number', breakeven: 'number' };
const LONG = ['notes', 'stage'];
const REQUIRED = ['artist', 'startDate'];

let editing = null;
let opened = {};
let onSaved;

function input(key, label, value) {
  const control = el(LONG.includes(key) ? 'textarea' : 'input', { name: key, required: REQUIRED.includes(key), maxLength: 2000 });
  if (TYPES[key]) control.type = TYPES[key];
  // A number field reads both comma and point and always gives us a point
  if (control.type === 'number') Object.assign(control, { min: 0, step: '0.01' });
  if (key === 'artist') Object.assign(control, { placeholder: 'Navn - Setup', pattern: '.*\\S - \\S.*', title: 'Navn - Setup' });
  control.value = value ?? '';
  return el('label', { className: LONG.includes(key) ? 'long' : '' }, label, control);
}

const values = () => Object.fromEntries([...new FormData(byId('form'))].map(([key, value]) => [key, value.trim() || null]));

// show: null for a new one
export function openForm(show, labels) {
  editing = show;
  byId('dialog-title').textContent = show ? `Ret ${show.id}` : 'Nyt show';
  byId('error').textContent = '';
  byId('fields').replaceChildren(...Object.entries(labels).map(([key, label]) => input(key, label, show?.[key])));
  opened = values();
  byId('dialog').showModal();
}

async function save(event) {
  event.preventDefault();
  const now = values();
  // Only what was changed here, so a correction from Back Office made meanwhile is not overwritten with the old value
  const changed = Object.fromEntries(Object.entries(now).filter(([key, value]) => value !== opened[key]));
  try {
    if (editing) await send('PATCH', `/shows/${editing.id}`, changed);
    else await send('POST', '/shows', now);
    byId('dialog').close();
    onSaved();
  } catch (err) {
    byId('error').textContent = err.message;
  }
}

export function setupForm(saved) {
  onSaved = saved;
  byId('form').addEventListener('submit', save);
  byId('cancel').addEventListener('click', () => byId('dialog').close());
}
