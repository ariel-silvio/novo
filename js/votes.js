// The four votes. Edit the wording here; ids must stay v1..v4
// (database.rules.json only accepts these ids).
// img: the picture of Mette the voting page shows with each question.
export const VOTES = [
  { id: 'v1', label: 'Vote 1', short: 'after the cut', slide: 6,
    question: 'After the cut, would Mette stay?',
    context: 'Novo has just announced 9,000 job cuts. Investors got the numbers on day one; staff wait weeks to hear who is affected. The biotech that wanted her is still hiring.',
    img: 'img/phone/mette-phone-night.jpg', alt: 'Mette reads the news on her phone in a dark lab' },
  { id: 'v2', label: 'Vote 2', short: 'after the office rule', slide: 7,
    question: 'With the office rule too, would Mette stay?',
    context: 'The next day: five days a week in the office, for every office role, from January 2026.',
    img: 'img/phone/mette-office.jpg', alt: 'Mette at a crowded office desk, head in hand' },
  { id: 'v3', label: 'Vote 3', short: 'after the new leaders', slide: 8,
    question: 'With new leaders on top too, would Mette stay?',
    context: 'In five months the CEO, the chief scientist, the board chair and the head of manufacturing all left.',
    img: 'img/phone/mette-window.jpg', alt: 'Mette at a lab window at the end of the day, bag in hand' },
  { id: 'v4', label: 'Vote 4', short: 'with our redo', slide: 13,
    question: 'With our redo, would Mette stay?',
    context: 'Same cut, different order: critical roles secured first, staff told in the same hour as the market, office rules by role, one leadership standard with local coaching.',
    img: 'img/phone/mette-team-meeting.jpg', alt: 'Mette in a team meeting with her manager' },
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
