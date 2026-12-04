// Screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward with the autopilot, so the frame is what a real mission
// looks like — and the same seed always gives the same frame.
import { createAudio } from './audio.js';
import { createGame, runAutopilot, startMission } from './game.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';
import { chartedCount } from './world.js';

// A silent audio object: the staged scenes never make a sound.
const silentAudio = createAudio();
silentAudio.muted = true;

/**
 * Set `game` to the named scene and return the screen to draw over it.
 * start: the ship at Port Vela, mission about to begin.
 * play: mid-mission — two worlds charted, scan pulse out, log filling up.
 * end: the mission complete screen, all eight bodies charted, home again.
 */
export function stageShot(name, game) {
  if (name === 'play') {
    const fresh = startMission(game);
    // Fly the real autopilot only until three worlds are charted, so the
    // frame shows a mission under way — not one already finished.
    for (let i = 0; i < 24; i += 1) {
      if (fresh.screen !== SCREEN_PLAY) break;
      if (chartedCount(fresh.world) >= 3) break;
      runAutopilot(fresh, 5, silentAudio);
    }
    return { game: fresh, screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    const fresh = startMission(game);
    runAutopilot(fresh, 700, silentAudio);
    // The autopilot may still be one find short if fuel forced a detour;
    // the end screen is only honest when the mission is complete, so run
    // the rest of the clock out before staging it.
    if (fresh.screen !== SCREEN_OVER) runAutopilot(fresh, 120, silentAudio);
    return { game: fresh, screen: fresh.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  // Start: a fresh mission, just launched at Port Vela — ship, station,
  // HUD, log and the mission banner all in frame.
  const fresh = startMission(game);
  return { game: fresh, screen: SCREEN_PLAY };
}
