// Q&A answers for the speakers, grouped by theme (Ariel, 18 Dec). Only for
// the speaker view and qa.html: never on the shared screen. Facts come from
// the slides, the speaker notes and the speaker guide's "who answers what".
// Keep answers short: one breath, then stop.
//   who: A Amjad, R Ariel, B Rebecca, '' anyone · s: slide to point at
export const QA_RULE = 'If a question goes beyond our sources, say so, then give the closest fact we do have. Slide 16 stays up.';

export const QA = [
  { theme: 'Why Novo, why this cut', who: 'A', items: [
    { q: 'Why cut when revenue was still growing?', s: 5,
      a: 'Novo was not failing, it was being caught. Revenue still grew in 2025, from about €39bn to €41bn, but more slowly. Lilly became the most valuable healthcare company in Nov 2023, and Zepbound passed Wegovy in US weekly prescriptions in Mar 2025. The new CEO, Mike Doustdar, started in Aug 2025 and announced the cut five weeks later.' },
    { q: 'How big is Novo for Denmark?', s: 3,
      a: 'Worth over €550bn in 2024, and more than Denmark’s whole GDP in Aug 2023. Denmark’s economy grew 1.8% in 2023; without pharma it would have shrunk (−0.1%). So a Novo cut is national news.' },
    { q: 'How much depends on one family of medicines?', s: 3,
      a: 'About three quarters: 76% of 2025 revenue came from GLP-1 medicines (Ozempic, Wegovy).' },
    { q: 'Why did headcount grow so fast?', s: 4,
      a: 'From about 48,000 staff in 2021 to over 77,000 in 2024, 60% in three years, about 3,000 of them from factory sites bought from Catalent. Our reading: hiring was planned for growth, not for a slowdown.' },
  ] },
  { theme: 'The cut: numbers and process', who: 'R', items: [
    { q: 'How big was the cut?', s: 6,
      a: 'About 9,000 roles, 11.5% of 78,400 staff (1 in 9), about 5,000 in Denmark. Savings of DKK 8bn a year by end 2026, about €1.1bn.' },
    { q: 'Was AI the reason?', s: 6,
      a: 'The announcement does not mention AI. The stated reason was speed: “we need a shift in our mindset and approach so we can be faster and more agile” (Doustdar). In our case AI is a parallel thread, not the cause.' },
    { q: 'How long did staff wait?', s: 6,
      a: 'Announced 10 Sept 2025. In Denmark notices started around 23 Sept, almost two weeks later; in most other countries by the end of October. Many read it in the news first (DR headline that morning).' },
    { q: 'Could Novo have told staff before the market?', s: 14,
      a: 'No. It is listed, and the EU market disclosure rule (MAR) says price-sensitive news goes out fast. That is why our fix says “the same hour”, with managers briefed ahead, not “before investors”.' },
    { q: 'Was Novo fair to the people who left?', s: 10,
      a: 'In Denmark, yes: paid notice, extra severance and outplacement; unions called it better than the legal minimum. Caveat: the terms are confirmed for Denmark only. A broad confidentiality clause drew criticism.' },
  ] },
  { theme: 'The office rule', who: 'R', items: [
    { q: 'What exactly was the rule?', s: 7,
      a: 'Announced 11 Sept 2025, the day after the cut: from Jan 2026, office staff work from the office five days a week. Individual arrangements with a manager were still possible, but the default was one rule for all.' },
    { q: 'Did Novo stick to it?', s: 7,
      a: 'Not fully. By Jan 2026, in practice, it was looser than announced (MedWatch and Finans, 26 Jan 2026). That is our fairness point: one rule, quiet exceptions.' },
    { q: 'Why does it matter so much in Denmark?', s: 7,
      a: 'Flexible hours are normal there: leave early for children and make up the time later, work from home for a delivery or a tradesperson, and employers often pay for home broadband. A five-day rule cut against everyday practice.' },
    { q: 'Isn’t the office better for collaboration?', s: 13,
      a: 'We don’t propose remote work. We propose days set by the work: a lab is not a finance team. Bloom and colleagues found hybrid work cut quits by a third, with no drop in performance reviews.' },
  ] },
  { theme: 'New leaders at the same time', who: 'R', items: [
    { q: 'Who changed, and when?', s: 8,
      a: 'Aug 2025: Doustdar replaced Lars Fruergaard Jørgensen as CEO; CSO Marcus Schindler’s retirement was announced 29 Jul with the new CEO, effective 7 Aug. Nov: seven board members left, including chair Helge Lund, after a change led by the Novo Nordisk Foundation. Dec: Henrik Wulff (manufacturing and supply) left.' },
    { q: 'How many new managers were there?', s: 8,
      a: '288 new line managers started between 1 Apr and 1 Jun 2026 alone (Novo wellbeing page). By 1 June, 114 of them had done the wellbeing module.' },
    { q: 'Is there research behind the leadership point?', s: 11,
      a: 'Not on our slide: that point is our own reading of the case, and we say so. The cut and the office points have studies (Brockner; Bloom).' },
  ] },
  { theme: 'Survivors and the hidden cost', who: 'R', items: [
    { q: 'Does 13,000 mean 4,000 people quit?', s: 9,
      a: 'No. Novo had about 13,000 fewer full-time staff a year later, but it did not split the extra 4,000: retirements, quits and unfilled jobs are mixed. Not 4,000 quits, and not 13,000 layoffs.' },
    { q: 'What is survivor syndrome?', s: 9,
      a: 'The people who keep their jobs lose trust and commitment after a layoff. Trevor and Nyberg: firms that downsize see more people quit afterwards, not fewer. Our votes showed the same thing in the room.' },
    { q: 'What do the class votes prove?', s: 9,
      a: 'Nothing statistical: it is a class poll, not a survey of Novo staff. It shows the mechanism: three pieces of news, and a stayer’s answer moves.' },
  ] },
  { theme: 'Hiring again', who: 'B', items: [
    { q: 'How much did Novo rehire?', s: 12,
      a: 'About 2,000 offers by Apr 2026, 1,400 people started, about 400 of them in Denmark. Senior leaders were also hired from outside in early 2026 (base prospectus, May 2026). Dismissed staff could take jobs in other Novo companies and keep their severance.' },
    { q: 'Isn’t rehiring normal after a restructuring?', s: 12,
      a: 'Selective rehiring is normal. The problem was that the cut and the rebuild were never planned as one, so Novo paid twice: once to let people go, and again to recruit.' },
    { q: 'Were there more cuts later?', s: 12,
      a: 'Yes, in Nov and Dec 2026: about 215 US sales jobs (Fierce, 20 Nov 2026) and a strategy unit in Denmark (Reuters, 2 Dec 2026).' },
  ] },
  { theme: 'Our three fixes', who: 'B', items: [
    { q: 'Isn’t your plan slower?', s: 14,
      a: 'The whole redo costs about two weeks and none of the savings. The plan is capped at two weeks, owned by the CEO (risk 2). Losing the critical scientists costs years.' },
    { q: 'Won’t a voluntary package lose the best people?', s: 14,
      a: 'Yes, that is the biggest risk, and the one people miss: those with the best outside offers leave first. So critical roles are excluded and each unit has a cap.' },
    { q: 'What does “central what, local how” mean?', s: 13,
      a: 'Safety, ethics and one leadership standard are the same everywhere. Each site adapts the how: coaching in its own language, office days set by the work, AI upskilling open to everyone, and after a cut, leaders reset the workload of those who stay. Central minimum rules and quarterly checks, owned by the head of HR.' },
    { q: 'Doesn’t “office days by role” create two classes of staff?', s: 14,
      a: 'It could, so days are set by the work, not by rank, and every team gets the same six-month review, owned by the site heads.' },
    { q: 'What was wrong with how the cut was done?', s: 13,
      a: 'News first, then weeks of waiting; Bloomberg reported some staff got 24 hours to accept a demotion or take severance; in Aug 2025 Novo withdrew offers from new hires days before they started. Brockner: fair process is what makes hard news acceptable.' },
    { q: 'Is this what Novo did?', s: 13,
      a: 'No. These are our proposals, not Novo policy.' },
  ] },
  { theme: 'How we would know it works', who: 'B', items: [
    { q: 'What would you measure?', s: 15,
      a: 'Four numbers. Stress symptoms: 13.8% (2024), 14.0% (2025), against Novo’s own goal of 10% lower a year, which it missed. New managers trained in leading wellbeing: 114 of 288 by June 2026, all by mid-2027. Regretted exits in critical research and quality roles: not public, so publish it. AI upskilling: only a target so far.' },
    { q: 'Why those four?', s: 15,
      a: 'One per fix, plus wellbeing. Novo publishes two of the four today; we would publish all four, so staff can see whether trust is coming back.' },
  ] },
  { theme: 'About our talk', who: '', items: [
    { q: 'Is Mette real?', s: 4,
      a: 'No. She is a fictional composite, and her pictures are AI-generated illustrations (labelled on the slides). Every company fact around her is real and sourced.' },
    { q: 'Where do your facts come from?', s: null,
      a: 'Each slide has its sources line: Novo releases and its wellbeing page, Bloomberg, DR, MedWatch and Finans, Fierce, Reuters, the base prospectus, and the research of Brockner, Bloom and colleagues, and Trevor and Nyberg.' },
    { q: 'Which course module does this connect to?', s: 10,
      a: 'Module 9, Difficult decisions on people (compassion, transparency, fairness), and Module 2, Remote and hybrid work, for the office rule.' },
  ] },
];
