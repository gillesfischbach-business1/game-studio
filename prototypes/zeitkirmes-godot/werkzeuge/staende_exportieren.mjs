// Übernimmt Stände und stilles Zelt aus der Browser-Fassung (einzige Textquelle) und
// schreibt dazu die gesprochenen Sätze. Aufruf: node werkzeuge/staende_exportieren.mjs
import { writeFileSync } from 'node:fs';
import { STALLS, QUIET, STAND } from '../../zeitkirmes-2026/js/content.js';

const save = (name, data) => writeFileSync(new URL('../data/' + name, import.meta.url), JSON.stringify(data, null, 2) + '\n');
save('staende.json', { stand: STAND, staende: STALLS, stilles_zelt: QUIET });

// Die Betreiber laden ein und fragen, sagen aber nie, welche Sichtweise richtig ist.
const gruss = {
  klima: 'Hau den Lukas! Heute geht es um den Hitzerekord.',
  ki: 'Willkommen im Spiegelkabinett. Hier geht es um künstliche Intelligenz.',
  social: 'Daumen bereit? Bei mir geht es um Kinder, Jugendliche und soziale Medien.',
  energie: 'Einmal Ölpreisschaukel? Hier geht es um Energie und Preise.',
  handel: 'Dosenwerfen mit Zoll! Hier geht es um den Welthandel.',
  wahlen: 'Dreh am Glücksrad. 2026 wurde oft gewählt.',
  jugend: 'Komm auf die Tribüne. Hier geht es um die junge Generation.',
  raum: 'Einsteigen ins Raketenkarussell. Es geht hinaus ins All.',
  sport: 'Schuss auf die Torwand! Hier geht es um die Weltmeisterschaft.',
  migration: 'Hier am Grenztor geht es um Migration und Asyl.',
  lux: 'Moien! Am Lëtzebuerger Stand geht es um die Renten.',
};
const dialog = {
  richtig: 'Gut geschätzt!',
  daneben: 'Nicht ganz. Schau dir an, was wirklich passiert ist.',
  sichtweisen: 'Dazu gibt es verschiedene Sichtweisen. Lies sie in Ruhe.',
  notiert: 'Ist notiert. Du bekommst deinen Stempel.',
  stilles_zelt: 'Hier ist es still. Es geht um Krieg, Krankheit und Tod. Du entscheidest, ob du hineingehst.',
};
for (const s of STALLS) {
  if (!gruss[s.id]) throw new Error('Kein Gruss für ' + s.id);
  Object.assign(dialog, { [s.id + '_gruss']: gruss[s.id], [s.id + '_schaetzen']: s.guess.q, [s.id + '_meinung']: s.ask });
}
save('dialog_staende.json', dialog);
console.log(STALLS.length, 'Stände,', Object.keys(dialog).length, 'Sätze');
