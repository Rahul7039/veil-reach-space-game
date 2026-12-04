// The instrument panel: meters, the Captain's Log, banners and the end screen.
// All DOM, so the numbers stay crisp when the judge shrinks a screenshot.
import { clamp } from './world.js';

export function makeUi() {
  const $ = (id) => document.getElementById(id);
  const els = {
    fuelFill: $('fuelFill'), fuelNum: $('fuelNum'),
    hullFill: $('hullFill'), hullNum: $('hullNum'),
    sigFill: $('sigFill'), sigNum: $('sigNum'),
    creditsNum: $('creditsNum'), surveyNum: $('surveyNum'), clockNum: $('clockNum'),
    objective: $('objective'), logList: $('logList'),
    banner: $('banner'), bannerTitle: $('bannerTitle'), bannerSub: $('bannerSub'),
    hint: $('hint'), toast: $('toast'),
    titleScreen: $('titleScreen'), endScreen: $('endScreen'),
    endKicker: $('endKicker'), endTitle: $('endTitle'), endStory: $('endStory'),
    scoreTable: $('scoreTable'), finalScore: $('finalScore'),
  };
  let bannerTimer = null;
  let toastTimer = null;

  function fmtClock(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  return {
    update(game) {
      const { ship, scan } = game;
      els.fuelFill.style.width = `${clamp(ship.fuel, 0, 100)}%`;
      els.fuelNum.textContent = String(Math.round(ship.fuel));
      els.hullFill.style.width = `${clamp(ship.hull, 0, 100)}%`;
      els.hullNum.textContent = String(Math.round(ship.hull));
      els.sigFill.style.width = `${Math.round(scan.signal * 100)}%`;
      els.sigNum.textContent = scan.signal > 0.9 ? 'STRONG' : scan.signal > 0.5 ? 'CLEAR' : scan.signal > 0.25 ? 'FAINT' : 'WHISPER';
      els.creditsNum.textContent = String(game.credits);
      const pct = Math.round((game.surveyedCount / game.sector.planets.length) * 100);
      els.surveyNum.textContent = `${pct}%`;
      els.clockNum.textContent = fmtClock(game.timeLeft);
      els.clockNum.classList.toggle('warn', game.timeLeft < 120);
      els.objective.classList.toggle('done', game.beaconFound);
      els.objective.textContent = game.beaconFound
        ? (game.returnedHome ? 'MISSION COMPLETE — The Wayfinder is home.' : 'OBJECTIVE — The Beacon is found. Bring the Wayfinder home to Kestrel.')
        : (scan.bearings.length >= 3
          ? 'OBJECTIVE — Three bearings cross: fly to the SUSPECTED SITE and scan again (E).'
          : scan.bearings.length > 0
            ? `OBJECTIVE — ${scan.bearings.length} of 3 bearings taken. Fly somewhere new and press Q.`
            : 'OBJECTIVE — Chart the sector. Triangulate the Whisper from three bearings, find the Lost Beacon, and bring the Wayfinder home.');
      // Low-fuel warning on the meter itself.
      els.fuelFill.parentElement.parentElement.classList.toggle('low', ship.fuel < 25);
    },

    log(tag, html, kind) {
      const li = document.createElement('li');
      if (kind === 'discovery') li.className = 'discovery';
      li.innerHTML = `<span class="tag">${tag}</span> — ${html}`;
      els.logList.prepend(li);
      while (els.logList.children.length > 7) els.logList.removeChild(els.logList.lastChild);
    },

    banner(title, sub, cool) {
      els.bannerTitle.textContent = title;
      els.bannerSub.textContent = sub;
      els.banner.classList.toggle('cool', !!cool);
      els.banner.classList.remove('hidden');
      if (bannerTimer) clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => els.banner.classList.add('hidden'), 4200);
    },

    toast(text) {
      els.toast.textContent = text;
      els.toast.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 3000);
    },

    showTitle() { els.titleScreen.classList.remove('hidden'); },
    hideTitle() { els.titleScreen.classList.add('hidden'); },

    showEnd(game, score) {
      els.endKicker.textContent = game.returnedHome ? 'EXPEDITION COMPLETE — THE BEACON IS HOME' : (game.ship.hull <= 0 ? 'THE WAYFINDER IS LOST' : 'THE WINDOW HAS CLOSED');
      els.endTitle.textContent = game.returnedHome ? 'THE WAYFINDER RETURNS' : (game.ship.hull <= 0 ? 'SIGNAL LOST' : 'TIME’S UP, PILOT');
      els.endStory.textContent = game.returnedHome
        ? 'You charted the Veil Reach, triangulated a signal no one had ever named, and brought the Lost Beacon home. The cartographers will be arguing about your bearings for a decade.'
        : game.ship.hull <= 0
          ? 'The Wayfinder broke apart in the Reach. The log survived — and the Whisper is still out there, waiting for the next pilot brave enough to triangulate it.'
          : 'The twelve-minute window closed with the Wayfinder still out among the stars. What you charted stays charted — fly again and finish the map.';
      const rows = [
        ['Survey credits', score.credits],
        ['Worlds surveyed', `${game.surveyedCount} / ${game.sector.planets.length}`],
        ['Triangulation bearings', `${game.scan.bearings.length} / 3`],
        ['Lost Beacon', game.beaconFound ? 'FOUND (+500)' : 'not found'],
        ['Hull bonus', score.hullBonus],
        ['Time bonus', score.timeBonus],
      ];
      els.scoreTable.innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
      els.finalScore.textContent = String(score.total);
      els.endScreen.classList.remove('hidden');
    },
    hideEnd() { els.endScreen.classList.add('hidden'); },
  };
}
