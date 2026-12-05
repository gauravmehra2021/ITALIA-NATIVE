import { bestMatch, normalizeSentence, passMark, scorePercent, shuffled, similarity, wordTokens } from '../src/lesson/logic';

describe('lesson rules (same as the website)', () => {
  it('shuffles the same way every time for the same exercise', () => {
    const list = ['uno', 'due', 'tre', 'quattro', 'cinque'];
    expect(shuffled(list, 'ex-1')).toEqual(shuffled(list, 'ex-1'));
    expect([...shuffled(list, 'ex-1')].sort()).toEqual([...list].sort());
    expect(list).toEqual(['uno', 'due', 'tre', 'quattro', 'cinque']); // input untouched
  });

  it('never shows a word-order exercise already solved', () => {
    for (let i = 0; i < 300; i++) {
      const answer = 'Io mi chiamo Marco';
      const tokens = wordTokens(answer, `seed-${i}`);
      expect(tokens.map(x => x.w).join(' ')).not.toBe(answer);
      expect(tokens).toHaveLength(4);
    }
  });

  it('checks word order without punctuation, case or spaces', () => {
    expect(normalizeSentence('Come  stai?')).toBe(normalizeSentence('come stai'));
    expect(normalizeSentence('«Sì», grazie!')).toBe('sì grazie');
  });

  it('scores like the website and the API pass marks', () => {
    expect(scorePercent(2, 3)).toBe(67);
    expect(scorePercent(0, 0)).toBe(0);
    expect(scorePercent(5, 5)).toBe(100);
    expect(passMark('Exam')).toBe(60);
    expect(passMark('Vocabulary')).toBe(50);
  });

  it('accepts a typed role-play answer with small slips, refuses a different one', () => {
    const replies = [{ italian: 'Vorrei un caffè, per favore.', english: 'I would like a coffee, please.' }, { italian: 'Un tè, grazie.', english: 'A tea, thanks.' }];
    expect(bestMatch('vorrei un caffe per favore', replies)?.italian).toBe('Vorrei un caffè, per favore.');
    expect(bestMatch('Un te grazie', replies)?.italian).toBe('Un tè, grazie.');
    expect(bestMatch('buongiorno', replies)).toBeNull();
    expect(similarity('', 'ciao')).toBe(0);
  });
});
