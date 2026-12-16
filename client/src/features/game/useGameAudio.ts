import { useEffect, useRef } from 'react';
import type { GameJ, LogJ } from '../../shared/types';
import { play, setMood, type Mood, type Sfx } from '../../shared/sound';

/** The sound a log line makes; production and income only for the player at this screen. */
function sfxFor(e: LogJ, you: number): Sfx | null {
  switch (e.k) {
    case 'rolled': return 'dice';
    case 'built':
      return e.what === 'city' ? 'city' : e.what === 'road' || e.what === 'ship' || e.what === 'bridge' ? 'road' : 'place';
    case 'improved': case 'metropolis': case 'progressVP': case 'islandBonus': case 'defender': return 'upgrade';
    case 'knight': case 'pathKnightPlaced': return 'place';
    case 'pathKnightMoved': case 'movedShip': case 'camel': return 'road';
    case 'produced': case 'harvest': case 'gold': case 'picked': case 'fished': return e.player === you ? 'collect' : null;
    case 'bankTrade': case 'traded': case 'goldBuy': return 'trade';
    case 'movedRobber': case 'movedPirate': return 'robber';
    case 'stole': case 'took': case 'tookProgress': case 'monopoly': return 'steal';
    case 'boughtDev': case 'playedDev': case 'playedProgress': case 'progressDrawn': case 'discarded': case 'progressDiscarded': case 'baCard': return 'card';
    case 'barbarians': case 'barbariansLanded': case 'barbariansWon': case 'barbariansLost': case 'barbariansDefeated':
    case 'barbarianMoved': case 'barbarianCaptured': case 'pillaged': case 'conquered': case 'knightLost':
      return 'barbarian';
    case 'won': return 'victory';
  }
  return null;
}

function moodOf(g: GameJ, you: number): Mood {
  if (g.winner >= 0) return 'calm';
  if (g.turn.phase === 'setup') return 'setup';
  if (g.players.some((p) => (p.seat === you && g.me ? g.me.vp : p.vp) >= p.target - 2)) return 'finale';
  if (g.ck && g.ck.barbarian >= g.ck.steps - 2) return 'tension';
  return 'calm';
}

/** Plays a sound for each new event in the game log and keeps the music in step with the game. */
export function useGameAudio(g: GameJ, you: number) {
  const seen = useRef<number | null>(null);
  const turnSeen = useRef('');

  useEffect(() => {
    const top = g.log.reduce((m, e) => Math.max(m, e.id), 0);
    if (seen.current === null || top < seen.current) {
      seen.current = top; // first state or a new game: don't replay what already happened
      return;
    }
    const fresh = g.log.filter((e) => e.id > seen.current!);
    seen.current = top;
    const sounds: Sfx[] = [];
    const rolled = fresh.some((e) => e.k === 'rolled');
    for (const e of fresh) {
      // A roll's income chimes as each card lands (RollFx), not all at once here.
      const s = rolled && e.k === 'produced' ? null : sfxFor(e, you);
      if (s && !sounds.includes(s)) sounds.push(s);
      if (e.k === 'rolled' && Array.isArray(e.dice) && (e.dice as number[])[0] + (e.dice as number[])[1] === 7 && !sounds.includes('robber')) sounds.push('robber');
    }
    // Dice first, then whatever the roll caused, a beat apart.
    sounds.slice(0, 3).forEach((s, i) => play(s, i === 0 ? 0 : 0.45 + (i - 1) * 0.25));
  }, [g.log, you]);

  const turnKey = `${g.turn.current}:${g.turn.turnNo}:${g.turn.phase === 'setup' ? g.turn.setupStep : ''}`;
  useEffect(() => {
    const first = turnSeen.current === '';
    turnSeen.current = turnKey;
    if (!first && g.turn.current === you && g.winner < 0 && (g.turn.phase === 'roll' || g.turn.phase === 'setup')) play('turn', 0.3);
  }, [turnKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const mood = moodOf(g, you);
  useEffect(() => setMood(mood), [mood]);
  useEffect(() => () => setMood('off'), []);
}
