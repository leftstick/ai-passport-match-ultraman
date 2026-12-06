/* Local progress. The web build never shares storage with the device. */
window.MG = window.MG || {};

MG.Save = (function () {
  var KEY = 'math-ultra-web-v1';

  function fresh() {
    return {
      v: 1,
      hero: 0,
      difficulty: 1,
      muted: false,
      lowAge: false,
      stars: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      cleared: [false, false, false, false, false, false, false, false, false],
      coins: 0,
      bestEndless: 0,
      bestHundred: 0,
      bestTime: 0,
      heroesSeen: {},
      monstersSeen: {},
      badges: {},
      tutorials: {},
    };
  }

  function load() {
    var base = fresh();
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return base;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return base;
      if (Array.isArray(data.stars)) {
        for (var i = 0; i < base.stars.length; i++) {
          base.stars[i] = Math.max(0, Math.min(3, Number(data.stars[i]) || 0));
        }
      }
      if (Array.isArray(data.cleared)) {
        for (var j = 0; j < base.cleared.length; j++) base.cleared[j] = !!data.cleared[j];
      }
      if (typeof data.hero === 'number' && data.hero >= 0 && data.hero < MG.HEROES.length) base.hero = data.hero;
      if (data.difficulty === 0 || data.difficulty === 1 || data.difficulty === 2) base.difficulty = data.difficulty;
      base.muted = !!data.muted;
      base.lowAge = !!data.lowAge;
      base.coins = Math.max(0, Number(data.coins) || 0);
      base.bestEndless = Math.max(0, Number(data.bestEndless) || 0);
      base.bestHundred = Math.max(0, Number(data.bestHundred) || 0);
      base.bestTime = Math.max(0, Number(data.bestTime) || 0);
      base.heroesSeen = data.heroesSeen || {};
      base.monstersSeen = data.monstersSeen || {};
      base.badges = data.badges || {};
      base.tutorials = data.tutorials || {};
    } catch (e) {
      /* A corrupt slot should never stop the game from starting. */
    }
    return base;
  }

  var data = load();
  var timer = 0;

  function save() {
    clearTimeout(timer);
    timer = setTimeout(saveNow, 120);
  }

  function saveNow() {
    clearTimeout(timer);
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {
      /* Private browsing can reject writes; the session still works. */
    }
  }

  function totalStars() {
    return data.stars.reduce(function (a, b) { return a + b; }, 0);
  }

  function addCoins(amount) {
    data.coins = Math.max(0, data.coins + amount);
    save();
  }

  function recordClear(stage, stars, coins) {
    var first = !data.cleared[stage];
    data.cleared[stage] = true;
    data.stars[stage] = Math.max(data.stars[stage], stars);
    if (first) data.coins += coins;
    save();
    return first;
  }

  function seenHero(index) {
    if (!data.heroesSeen[index]) {
      data.heroesSeen[index] = true;
      save();
    }
  }

  function seenMonster(index) {
    if (!data.monstersSeen[index]) {
      data.monstersSeen[index] = true;
      save();
    }
  }

  function reset() {
    data = fresh();
    saveNow();
    return data;
  }

  return {
    get data() { return data; },
    save: save,
    saveNow: saveNow,
    reset: reset,
    totalStars: totalStars,
    addCoins: addCoins,
    recordClear: recordClear,
    seenHero: seenHero,
    seenMonster: seenMonster,
  };
})();
