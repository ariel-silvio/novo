// The four votes. Edit the wording here; ids must stay v1..v4
// (database.rules.json only accepts these ids).
export const VOTES = [
  { id: 'v1', label: 'Vote 1', short: 'Mette’s offer', question: 'Does Mette stay?',
    context: 'Mette has an outside offer: a bigger role, hybrid, three days on site.' },
  { id: 'v2', label: 'Vote 2', short: '9,000 cuts', question: 'Is she still staying?',
    context: 'Novo has just announced about 9,000 job cuts. Nobody knows yet who is affected.' },
  { id: 'v3', label: 'Vote 3', short: '5 days in office', question: 'And now?',
    context: 'The next day: five days a week in the office, for everyone, from January.' },
  { id: 'v4', label: 'Vote 4', short: 'After the redo', question: 'Would she stay now?',
    context: 'Same cut, different delivery: retention deals, a date when everyone knows, office rules by role.' },
];

export const CHOICES = [
  { id: 'stay', label: 'She stays' },
  { id: 'leave', label: 'She leaves' },
];

export function stayShare(r) {
  const n = (r?.stay || 0) + (r?.leave || 0);
  return n ? Math.round((100 * (r.stay || 0)) / n) : null;
}
export function total(r) { return (r?.stay || 0) + (r?.leave || 0); }
