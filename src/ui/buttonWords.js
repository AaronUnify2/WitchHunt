// Button names in what's in his hands (Dec 22). Prompts, goals and the ledger's help are written for the
// controller; on the keyboard and mouse the same words come out with its keys. Pure.

// [the controller's words, the keyboard's]. Longest first where one holds another.
const KEYS = [
  [/D-pad \/ stick: move/g, 'Arrows: move'],
  [/D-pad: move/g, 'Arrows: move'],
  [/D-pad down/g, 'V'],
  [/D-pad up/g, 'M'],
  [/D-pad left/g, 'L'],
  [/D-pad right/g, 'H'],
  [/LB \/ RB/g, 'Q / R'],
  [/\b([Hh])old X\b/g, '$1old E'],
  [/\b([Hh])old B\b/g, '$1old G'],
  [/\b([Tt])ap X\b/g, '$1ap E'],
  [/\bA or tap\b/g, 'Enter or click'],
  [/\bB: close\b/g, 'Esc: close'],
  [/\bB: ([a-z])/g, 'Esc: $1'],
  [/\bA: ([a-z])/g, 'Enter: $1'],
  [/\bPress A\b/g, 'Press Enter'],
  [/\bRT\b/g, 'left click'],
  [/\bLT\b/g, 'right click'],
  [/\bY fires\b/g, 'F fires'],
];

export function buttonWords(text, device) {
  let t = String(text ?? '');
  if (device !== 'keyboardMouse') return t;
  for (const [pad, key] of KEYS) t = t.replace(pad, key);
  return t;
}
