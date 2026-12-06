/* Battle and time-attack state machines ported from main/core/. */
window.MG = window.MG || {};

(function () {
  var STAGES = MG.STAGES;
  var DIFF = MG.DIFFICULTIES;
  var HEROES = MG.HEROES;
  var RULES = MG.RULES;
  var Q = MG.Questions;

  var GAUGE_MAX = 20;
  var CRIT_MS = 3000;
  var ATTACK_MS = 520;
  var ENEMY_MS = 760;
  var GUARD_MS = 1100;
  var CLEAR_MS = 900;
  var BOSS_CLEAR_MS = 1200;
  var BEAM_LEAD_MS = 3000;
  var BEAM_INTERVAL_MS = 1200;
  var BEAM_MS = 8400;
  var BEAM_PERFECT_MS = 120;
  var BEAM_WINDOW_MS = 260;
  var BEAM_WIN_HITS = 3;
  var BEAM_GRACE_FORCE = 25;
  var ULT_TAIL_MS = 320;

  // Same table as main/core/ultimate.c.
  var ULT_DEFS = [
    { steps: 3, stepMs: 600, alternating: false, perfectMs: 70, windowMs: 180, damageHit: 1, damagePerfect: 1 },
    { steps: 3, stepMs: 420, alternating: false, perfectMs: 60, windowMs: 150, damageHit: 2, damagePerfect: 3 },
    { steps: 3, stepMs: 760, alternating: false, perfectMs: 126, windowMs: 324, damageHit: 1, damagePerfect: 1 },
    { steps: 1, stepMs: 800, alternating: false, perfectMs: 90, windowMs: 220, damageHit: 4, damagePerfect: 5 },
    { steps: 4, stepMs: 520, alternating: true, perfectMs: 70, windowMs: 170, damageHit: 1, damagePerfect: 1 },
    { steps: 3, stepMs: 340, alternating: false, perfectMs: 45, windowMs: 110, damageHit: 2, damagePerfect: 3 },
    { steps: 2, stepMs: 720, alternating: false, perfectMs: 110, windowMs: 280, damageHit: 3, damagePerfect: 4 },
    { steps: 3, stepMs: 480, alternating: false, perfectMs: 58, windowMs: 140, damageHit: 2, damagePerfect: 3 },
    { steps: 4, stepMs: 520, alternating: false, perfectMs: 70, windowMs: 170, damageHit: 1, damagePerfect: 2 },
    { steps: 3, stepMs: 560, alternating: false, perfectMs: 64, windowMs: 160, damageHit: 2, damagePerfect: 3 },
    { steps: 2, stepMs: 900, alternating: false, perfectMs: 130, windowMs: 320, damageHit: 4, damagePerfect: 5 },
    { steps: 3, stepMs: 500, alternating: true, perfectMs: 70, windowMs: 170, damageHit: 2, damagePerfect: 3 },
    { steps: 3, stepMs: 620, alternating: false, perfectMs: 84, windowMs: 200, damageHit: 2, damagePerfect: 3 },
    { steps: 3, stepMs: 600, alternating: false, perfectMs: 76, windowMs: 190, damageHit: 2, damagePerfect: 3 },
    { steps: 4, stepMs: 460, alternating: true, perfectMs: 64, windowMs: 150, damageHit: 1, damagePerfect: 2 },
    { steps: 2, stepMs: 760, alternating: false, perfectMs: 100, windowMs: 260, damageHit: 3, damagePerfect: 4 },
    { steps: 2, stepMs: 700, alternating: false, perfectMs: 90, windowMs: 230, damageHit: 3, damagePerfect: 4 },
    { steps: 3, stepMs: 640, alternating: false, perfectMs: 80, windowMs: 190, damageHit: 2, damagePerfect: 3 },
  ];

  function clamp(value, low, high) {
    if (value < low) return low;
    if (value > high) return high;
    return value;
  }

  function campaignQuestionMs(stage, difficulty, hero) {
    var def = STAGES[stage];
    var diff = DIFF[difficulty];
    var ms = def.questionMs + diff.timeBonus;
    if (def.rules & RULES.FAST_GAUGE) ms = Math.floor(ms * 9 / 10);
    if (HEROES[hero].perk === 'time') ms += 800;
    return clamp(ms, 2500, 45000);
  }

  function critWindowFor(difficulty, hero) {
    var window = DIFF[difficulty].critWindow;
    if (HEROES[hero].perk === 'critZone') window = Math.floor(window * 13 / 10);
    return clamp(window, 1, 70);
  }

  function hasRule(stage, rule) {
    return (STAGES[stage].rules & rule) !== 0;
  }

  /* ===================== Battle ===================== */
  function Battle(opts, emit) {
    opts = opts || {};
    this.emit = emit || function () {};
    this.mode = opts.mode || 'campaign';
    this.wave = opts.wave || 1;
    this.stage = clamp(Number(opts.stage) || 0, 0, STAGES.length - 1);
    this.difficulty = clamp(Number(opts.difficulty) || 0, 0, DIFF.length - 1);
    this.hero = clamp(Number(opts.hero) || 0, 0, HEROES.length - 1);
    this.hundred = !!opts.hundred;
    this.lowAge = !!opts.lowAge;
    this.maxWrong = opts.maxWrong || 0;
    this.boss = STAGES[this.stage].boss;
    this.monster = opts.monster != null ? opts.monster : this.stage;

    var diff = DIFF[this.difficulty];
    this.heroHpMax = diff.hp;
    this.heroHp = opts.heroHp != null ? clamp(opts.heroHp, 1, this.heroHpMax) : this.heroHpMax;
    this.monsterHpMax = Math.max(2, STAGES[this.stage].monsterHp + diff.monsterDelta + (opts.bossBonusHp || 0));
    this.monsterHp = this.monsterHpMax;
    this.score = opts.score || 0;
    this.scoreBonusPct = opts.scoreBonusPct || 0;
    this.critWindow = critWindowFor(this.difficulty, this.hero);

    this.rng = Q.makeRng((opts.seed || ((Date.now() & 0xffffffff) >>> 0)) ^
      ((0x9e3779b9 + this.stage * 131 + this.hero * 17) >>> 0));

    this.history = [];
    this.question = null;
    this.questionIndex = 0;
    this.questionMs = 0;
    this.questionRemainingMs = 0;
    this.phase = 'question';
    this.phaseMs = 0;
    this.paused = false;
    this.answerLocked = false;
    this.lastChoice = null;
    this.reveal = null;
    this.lastEvent = null;

    this.combo = 0;
    this.bestCombo = 0;
    this.gauge = 0;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.missStreak = 0;
    this.answerTotalMs = 0;
    this.answerCount = 0;
    this.fastestAnswerMs = 0;

    this.assistActive = false;
    this.lastStandUsed = false;
    this.lastStandBonus = false;
    this.shieldUsed = false;
    this.hintUsed = false;
    this.armorBroken = false;
    this.enraged = false;

    this.critMarker = 0;
    this.critCenter = 50;
    this.critWindowEffective = this.critWindow;
    this.critBonus = false;
    this.critPerfect = false;
    this.critLocked = false;

    this.guardDir = 0;
    this.guardResolved = false;

    this.ultimate = null;
    this.lastUltAllHit = false;
    this.beam = null;

    this.stars = 0;
    this.clearReported = false;
    this.resultShown = false;
    this.tutorialCritShown = false;

    this.nextQuestion(true);
  }

  Battle.prototype.nextQuestion = function (first) {
    this.assistActive = this.missStreak >= 2;
    this.enraged = hasRule(this.stage, RULES.ENRAGE) && this.monsterHp * 2 <= this.monsterHpMax;
    this.questionMs = this.calcQuestionMs();
    this.questionRemainingMs = this.questionMs;
    this.lastStandBonus = false;
    this.hintUsed = false;
    this.phase = 'question';
    this.phaseMs = 0;
    this.answerLocked = false;
    this.lastChoice = null;
    this.reveal = null;
    this.critLocked = false;

    if (this.hundred) {
      this.question = Q.hundred(this.rng);
    } else {
      var tier = Q.campaignTier(this.stage, this.difficulty);
      if (this.lowAge && tier > 1) tier--;
      this.question = Q.generate(tier, this.assistActive, this.rng, this.history);
    }
    if (this.history.length >= 4) this.history.shift();
    this.history.push(this.question);
    this.questionIndex++;
    this.emit('question', { battle: this, question: this.question, first: !!first });
  };

  Battle.prototype.calcQuestionMs = function () {
    var ms = campaignQuestionMs(this.stage, this.difficulty, this.hero);
    if (this.assistActive) ms += 2000;
    if (this.lastStandBonus) ms += 1000;
    if (this.enraged) ms -= 1000;
    return clamp(ms, 2000, 46000);
  };

  Battle.prototype.recordAnswerTime = function () {
    var used = this.questionMs - this.questionRemainingMs;
    if (used < 0) used = 0;
    if (used > this.questionMs) used = this.questionMs;
    this.answerTotalMs += used;
    this.answerCount++;
    if (this.fastestAnswerMs === 0 || used < this.fastestAnswerMs) this.fastestAnswerMs = used;
  };

  Battle.prototype.addGauge = function (amount) {
    if (HEROES[this.hero].perk === 'gauge') amount = Math.floor(amount * 5 / 4);
    this.gauge = Math.min(GAUGE_MAX, this.gauge + amount);
  };

  Battle.prototype.choose = function (index) {
    if (this.paused || this.phase !== 'question' || this.answerLocked) return 'locked';
    this.answerLocked = true;
    this.lastChoice = index;
    this.reveal = this.question.correctIndex;
    if (index === this.question.correctIndex) {
      this.onCorrect();
      return 'correct';
    }
    this.onWrong(index, false);
    return 'wrong';
  };

  Battle.prototype.timeout = function () {
    if (this.phase !== 'question' || this.answerLocked) return;
    this.answerLocked = true;
    this.lastChoice = null;
    this.reveal = this.question.correctIndex;
    this.emit('timeout', { battle: this });
    this.onWrong(-1, true);
  };

  Battle.prototype.onCorrect = function () {
    this.combo++;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    this.correctCount++;
    this.missStreak = 0;
    this.recordAnswerTime();

    var speedBonus = this.questionMs > 0
      ? Math.floor(this.questionRemainingMs * 80 / this.questionMs) : 0;
    var gain = 100 + this.combo * 20 + speedBonus;
    if (this.scoreBonusPct > 0) gain += Math.floor(gain * this.scoreBonusPct / 100);
    this.score += gain;
    this.addGauge(4);
    if (hasRule(this.stage, RULES.FAST_GAUGE)) this.addGauge(1);

    this.critWindowEffective = this.critWindow;
    if (this.questionMs > 0 && this.questionRemainingMs * 10 >= this.questionMs * 6) {
      this.critWindowEffective = Math.min(100, Math.floor(this.critWindowEffective * 5 / 4));
      this.critBonus = true;
    } else {
      this.critBonus = false;
    }
    if (this.lowAge) {
      this.critWindowEffective = Math.min(100, Math.floor(this.critWindowEffective * 5 / 4));
    }

    var half = Math.floor(this.critWindowEffective / 2);
    this.critCenter = this.rngRange(half, 100 - half);
    this.critMarker = 0;
    this.critPerfect = false;
    this.critLocked = false;
    this.phase = 'critical';
    this.phaseMs = CRIT_MS;

    this.emit('correct', { battle: this, gain: gain, combo: this.combo });
    this.emit('criticalStart', {
      battle: this,
      window: this.critWindowEffective,
      center: this.critCenter,
      duration: CRIT_MS,
    });

    if (this.mode === 'campaign' && this.stage <= 1 && !this.tutorialCritShown) {
      this.tutorialCritShown = true;
      this.emit('tutorial', { battle: this, kind: 'crit' });
    }
  };

  Battle.prototype.onWrong = function (index, isTimeout) {
    this.combo = 0;
    this.missStreak++;
    this.wrongCount++;
    this.recordAnswerTime();
    this.emit('wrong', { battle: this, chosen: index, timeout: !!isTimeout, correct: this.question.correctIndex });

    if (this.maxWrong > 0 && this.wrongCount >= this.maxWrong) {
      this.heroHp = 0;
      this.phase = 'over';
      this.emit('defeat', this.result());
      return;
    }

    if (!this.lowAge && hasRule(this.stage, RULES.GUARD_QTE)) {
      this.phase = 'guard';
      this.phaseMs = GUARD_MS;
      this.guardDir = this.rngBelow(2);
      this.guardResolved = false;
      this.emit('guardStart', { battle: this, dir: this.guardDir, duration: GUARD_MS });
      return;
    }

    this.applyEnemyHit();
    this.phase = 'enemy';
    this.phaseMs = ENEMY_MS;
    this.emit('enemyStart', { battle: this });
  };

  Battle.prototype.applyEnemyHit = function () {
    if (HEROES[this.hero].perk === 'shield' && !this.shieldUsed) {
      this.shieldUsed = true;
      this.emit('shield', { battle: this });
      return false;
    }
    if (this.heroHp > 0) this.heroHp--;
    if (this.heroHp === 1 && !this.lastStandUsed) {
      this.lastStandUsed = true;
      this.lastStandBonus = true;
    }
    this.emit('heroDamage', { battle: this, hp: this.heroHp });
    return true;
  };

  Battle.prototype.rngBelow = function (bound) { return this.rng.below(bound); };
  Battle.prototype.rngRange = function (low, high) {
    if (high <= low) return low;
    return low + this.rng.below(high - low + 1);
  };

  Battle.prototype.tick = function (dt) {
    if (this.paused || this.phase === 'over' || this.phase === 'done') return;
    dt = Math.max(0, Math.min(dt, 120));

    if (this.phase === 'question') {
      this.questionRemainingMs -= dt;
      if (this.questionRemainingMs <= 0) {
        this.questionRemainingMs = 0;
        this.timeout();
      }
      return;
    }

    if (this.phase === 'critical') {
      this.phaseMs -= dt;
      this.critMarker = clamp((CRIT_MS - this.phaseMs) * 100 / CRIT_MS, 0, 100);
      if (this.phaseMs <= 0) {
        this.phaseMs = 0;
        this.resolveCrit(false, false);
      }
      return;
    }

    if (this.phase === 'attack') {
      this.phaseMs -= dt;
      if (this.phaseMs <= 0) {
        this.phaseMs = 0;
        this.afterAttack();
      }
      return;
    }

    if (this.phase === 'enemy') {
      this.phaseMs -= dt;
      if (this.phaseMs <= 0) {
        this.phaseMs = 0;
        if (this.heroHp <= 0) {
          this.defeat();
        } else if (this.monsterHp <= 0) {
          this.killMonster();
        } else {
          this.nextQuestion(false);
        }
      }
      return;
    }

    if (this.phase === 'guard') {
      this.phaseMs -= dt;
      if (this.phaseMs <= 0) {
        this.phaseMs = 0;
        this.guardResolved = true;
        this.applyEnemyHit();
        this.phase = 'enemy';
        this.phaseMs = ENEMY_MS;
        this.emit('guardFail', { battle: this });
      }
      return;
    }

    if (this.phase === 'ultimate') {
      this.tickUltimate(dt);
      return;
    }

    if (this.phase === 'beam') {
      this.tickBeam(dt);
      return;
    }

    if (this.phase === 'clear') {
      this.phaseMs -= dt;
      if (this.phaseMs <= 0 && !this.resultShown) {
        this.resultShown = true;
        this.phase = 'done';
        this.emit('stageClear', this.result());
      }
    }
  };

  Battle.prototype.pressCrit = function () {
    if (this.phase !== 'critical' || this.critLocked) return;
    this.critLocked = true;
    var half = Math.floor(this.critWindowEffective / 2);
    var perfectHalf = Math.floor(this.critWindowEffective / 4);
    var distance = Math.abs(this.critMarker - this.critCenter);
    if (distance > half) {
      this.resolveCrit(false, false);
    } else {
      this.resolveCrit(true, distance <= perfectHalf);
    }
  };

  Battle.prototype.resolveCrit = function (hit, perfect) {
    if (this.phase !== 'critical') return;
    this.critPerfect = perfect;
    var damage = 1;
    if (hit) {
      damage = perfect ? 3 : 2;
      if (HEROES[this.hero].perk === 'critDamage') damage++;
      this.score += 100;
      if (perfect) this.score += 150;
      this.addGauge(4);
      if (this.combo > 0 && this.combo % 3 === 0) {
        damage++;
        this.score += 50;
      }
      if (this.combo >= 6 && this.combo % 3 === 0) this.addGauge(1);
      if (hasRule(this.stage, RULES.HALF_NONCRIT) && !perfect && damage > 1) damage = 1;
      if (hasRule(this.stage, RULES.ARMOR_BREAK)) {
        if (!this.armorBroken) {
          if (perfect) {
            damage++;
            this.armorBroken = true;
          } else if (damage > 1) {
            damage = 1;
          }
        } else {
          damage++;
        }
      }
    }
    this.applyMonsterDamage(damage);
    this.phase = 'attack';
    this.phaseMs = ATTACK_MS;
    this.emit('critResult', { battle: this, hit: !!hit, perfect: !!perfect, damage: damage });
  };

  Battle.prototype.applyMonsterDamage = function (damage) {
    if (damage <= 0) return;
    this.monsterHp = Math.max(0, this.monsterHp - damage);
    this.emit('monsterDamage', { battle: this, damage: damage, hp: this.monsterHp });
  };

  Battle.prototype.afterAttack = function () {
    if (this.monsterHp <= 0) {
      this.killMonster();
    } else {
      this.nextQuestion(false);
    }
  };

  Battle.prototype.killMonster = function () {
    if (this.boss) {
      this.startBeam();
    } else {
      this.startClear(false);
    }
  };

  Battle.prototype.startClear = function (fromBeam) {
    if (this.phase === 'clear' || this.phase === 'done') return;
    this.stars = this.calcStars();
    this.score += fromBeam ? (800 + this.heroHp * 100) : (500 + this.heroHp * 100);
    this.phase = 'clear';
    this.phaseMs = this.boss ? BOSS_CLEAR_MS : CLEAR_MS;
    this.clearReported = false;
    this.emit('ko', { battle: this, boss: this.boss, beamWin: !!fromBeam });
  };

  Battle.prototype.startBeam = function () {
    this.phase = 'beam';
    this.phaseMs = BEAM_MS;
    this.beamElapsed = 0;
    this.beamNextBeat = 0;
    this.beamPerfects = 0;
    this.beamHits = 0;
    this.beamJudges = [null, null, null, null, null];
    this.beamDecay = 0;
    this.beamForce = 0;
    if (HEROES[this.hero].perk === 'gauge' && this.lastUltAllHit) this.beamForce = 25;
    this.beamGrace = this.beamForce >= BEAM_GRACE_FORCE ? 1 : 0;
    this.beam = {
      force: this.beamForce,
      grace: this.beamGrace,
      judges: this.beamJudges,
      nextBeat: 0,
    };
    this.emit('beamStart', { battle: this });
  };

  Battle.prototype.beamBeatMs = function (index) {
    return BEAM_LEAD_MS + index * BEAM_INTERVAL_MS;
  };

  Battle.prototype.consumeBeam = function (elapsed) {
    if (this.beamNextBeat >= 5) return 'miss';
    var beat = this.beamBeatMs(this.beamNextBeat);
    var distance = Math.abs(elapsed - beat);
    var judge = distance <= BEAM_PERFECT_MS ? 'perfect' : (distance <= BEAM_WINDOW_MS ? 'hit' : 'miss');
    this.beamJudges[this.beamNextBeat] = judge;
    this.beamNextBeat++;
    if (judge === 'perfect') {
      this.beamPerfects++;
      this.beamForce = clamp(this.beamForce + 20, 0, 100);
    } else if (judge === 'hit') {
      this.beamHits++;
      this.beamForce = clamp(this.beamForce + 16, 0, 100);
    } else {
      this.beamForce = clamp(this.beamForce - 10, 0, 100);
    }
    this.beam.force = this.beamForce;
    this.beam.nextBeat = this.beamNextBeat;
    return judge;
  };

  Battle.prototype.pressBeam = function () {
    if (this.paused || this.phase !== 'beam') return 'none';
    if (this.beamNextBeat >= 5) {
      this.beamForce = clamp(this.beamForce - 5, 0, 100);
      this.emit('beamJudge', { battle: this, judge: 'miss', force: this.beamForce, extra: true });
      return 'miss';
    }
    var beat = this.beamBeatMs(this.beamNextBeat);
    var delta = this.beamElapsed - beat;
    if (delta < -BEAM_WINDOW_MS) {
      return 'early';
    }
    var index = this.beamNextBeat;
    var judge = this.consumeBeam(this.beamElapsed);
    this.emit('beamJudge', { battle: this, judge: judge, beat: index, force: this.beamForce });
    if (this.beamNextBeat >= 5) this.resolveBeam();
    return judge;
  };

  Battle.prototype.resolveBeam = function () {
    if (this.phase !== 'beam') return;
    if (this.beamPerfects + this.beamHits + this.beamGrace >= BEAM_WIN_HITS) {
      this.emit('beamWin', { battle: this });
      this.startClear(true);
    } else {
      this.monsterHp = 2;
      this.emit('beamLose', { battle: this });
      this.nextQuestion(false);
    }
  };

  Battle.prototype.tickBeam = function (dt) {
    var advance = Math.min(dt, BEAM_MS - this.beamElapsed);
    this.beamElapsed += advance;
    this.phaseMs = Math.max(0, BEAM_MS - this.beamElapsed);

    if (advance > 0 && this.beamForce > 0) {
      this.beamDecay += advance * 2;
      while (this.beamDecay >= 1000 && this.beamForce > 0) {
        this.beamDecay -= 1000;
        this.beamForce--;
      }
      this.beam.force = this.beamForce;
    }

    if (this.beamElapsed >= BEAM_MS) {
      while (this.beamNextBeat < 5) {
        var index = this.beamNextBeat;
        var judge = this.consumeBeam(BEAM_MS);
        this.emit('beamJudge', { battle: this, judge: judge, beat: index, force: this.beamForce, expired: true });
      }
      this.resolveBeam();
    }
  };

  Battle.prototype.canUltimate = function () {
    return this.phase === 'question' && this.gauge >= GAUGE_MAX && !this.paused;
  };

  Battle.prototype.useUltimate = function () {
    if (!this.canUltimate()) return false;
    this.gauge = 0;
    var def = ULT_DEFS[this.hero];
    this.ultimate = {
      hero: this.hero,
      steps: def.steps,
      stepMs: def.stepMs,
      alternating: def.alternating,
      perfectMs: def.perfectMs,
      windowMs: def.windowMs,
      damageHit: def.damageHit,
      damagePerfect: def.damagePerfect,
      step: 0,
      stepElapsed: 0,
      hits: 0,
      perfects: 0,
      allHit: true,
      tail: 0,
      totalMs: def.steps * def.stepMs + ULT_TAIL_MS,
    };
    this.phase = 'ultimate';
    this.phaseMs = this.ultimate.totalMs;
    this.answerLocked = true;
    this.emit('ultimateStart', { battle: this, ultimate: this.ultimate });
    return true;
  };

  Battle.prototype.ultimateInput = function () {
    var u = this.ultimate;
    if (!u || u.step >= u.steps) return 'ok';
    if (!u.alternating) return 'ok';
    return u.step % 2 === 0 ? 'up' : 'down';
  };

  Battle.prototype.pressUltimate = function (input) {
    var u = this.ultimate;
    if (this.phase !== 'ultimate' || !u || u.step >= u.steps) return 'none';
    var expect = this.ultimateInput();
    if (input !== expect) {
      this.consumeUltimate('miss');
      return 'miss';
    }
    var center = Math.floor(u.stepMs * 0.55);
    var distance = Math.abs(u.stepElapsed - center);
    var judge = distance <= u.perfectMs ? 'perfect' : (distance <= u.windowMs ? 'hit' : 'miss');
    var damage = 0;
    if (judge === 'perfect') {
      damage = u.damagePerfect;
      this.score += 200;
    } else if (judge === 'hit') {
      damage = u.damageHit;
      this.score += 100;
    }
    if (damage > 0) this.applyMonsterDamage(damage);
    this.consumeUltimate(judge);
    return judge;
  };

  Battle.prototype.consumeUltimate = function (judge) {
    var u = this.ultimate;
    if (!u) return;
    if (judge === 'perfect') {
      u.hits++;
      u.perfects++;
    } else if (judge === 'hit') {
      u.hits++;
    } else {
      u.allHit = false;
    }
    u.step++;
    u.stepElapsed = 0;
    this.emit('ultimateJudge', {
      battle: this,
      judge: judge,
      step: u.step,
      hits: u.hits,
      total: u.steps,
    });
  };

  Battle.prototype.tickUltimate = function (dt) {
    var u = this.ultimate;
    if (!u) return;
    var left = dt;
    while (left > 0 && u.step < u.steps) {
      var need = u.stepMs - u.stepElapsed;
      if (left < need) {
        u.stepElapsed += left;
        left = 0;
      } else {
        left -= need;
        this.consumeUltimate('miss');
      }
    }
    if (u.step >= u.steps) {
      u.tail += left;
      if (u.tail >= ULT_TAIL_MS) this.finishUltimate();
    }
  };

  Battle.prototype.finishUltimate = function () {
    if (this.phase !== 'ultimate') return;
    var u = this.ultimate;
    this.lastUltAllHit = !!u && u.allHit && u.hits === u.steps;
    if (this.lastUltAllHit) {
      if (HEROES[this.hero].perk === 'critDamage') this.addGauge(2);
      if (HEROES[this.hero].perk === 'shield') {
        this.applyMonsterDamage(2);
        this.shieldUsed = false;
      }
    }
    this.ultimate = null;
    this.emit('ultimateEnd', { battle: this });
    if (this.monsterHp <= 0) {
      this.killMonster();
    } else {
      this.nextQuestion(false);
    }
  };

  Battle.prototype.useHint = function () {
    if (this.phase !== 'question' || this.hintUsed || this.paused) return false;
    this.hintUsed = true;
    if (!hasRule(this.stage, RULES.HINT_FREE)) {
      if (this.questionRemainingMs > 1500) this.questionRemainingMs -= 1000;
      else this.questionRemainingMs = 500;
    }
    this.emit('hint', { battle: this, text: this.question.hint });
    return true;
  };

  Battle.prototype.pressGuard = function (dir) {
    if (this.phase !== 'guard' || this.guardResolved) return 'none';
    this.guardResolved = true;
    var want = this.guardDir === 0 ? 'up' : 'down';
    if (dir === want) {
      this.applyMonsterDamage(1);
      this.score += 80;
      this.phase = 'enemy';
      this.phaseMs = ENEMY_MS;
      this.emit('guardBlock', { battle: this });
      return 'block';
    }
    this.applyEnemyHit();
    this.phase = 'enemy';
    this.phaseMs = ENEMY_MS;
    this.emit('guardFail', { battle: this });
    return 'fail';
  };

  Battle.prototype.calcStars = function () {
    if (this.wrongCount === 0 && this.heroHp >= this.heroHpMax && this.answeredFastEnough()) return 3;
    if (this.wrongCount <= 1 && this.heroHp > 0) return 2;
    return 1;
  };

  Battle.prototype.answeredFastEnough = function () {
    if (this.answerCount === 0) return true;
    var budget = campaignQuestionMs(this.stage, this.difficulty, this.hero);
    return Math.floor(this.answerTotalMs / this.answerCount) <= Math.floor(budget * 65 / 100);
  };

  Battle.prototype.defeat = function () {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.heroHp = 0;
    this.stars = 0;
    this.emit('defeat', this.result());
  };

  Battle.prototype.pause = function () {
    if (this.phase === 'over' || this.phase === 'done') return;
    this.paused = true;
    this.emit('paused', { battle: this });
  };

  Battle.prototype.resume = function () {
    if (!this.paused) return;
    this.paused = false;
    this.emit('resumed', { battle: this });
  };

  Battle.prototype.averageMs = function () {
    return this.answerCount ? Math.floor(this.answerTotalMs / this.answerCount) : 0;
  };

  Battle.prototype.result = function () {
    return {
      mode: this.mode,
      wave: this.wave,
      stage: this.stage,
      boss: this.boss,
      difficulty: this.difficulty,
      hero: this.hero,
      monster: this.monster,
      stars: this.stars,
      score: this.score,
      correct: this.correctCount,
      wrong: this.wrongCount,
      bestCombo: this.bestCombo,
      averageMs: this.averageMs(),
      fastestMs: this.fastestAnswerMs,
      heroHp: this.heroHp,
      heroHpMax: this.heroHpMax,
    };
  };

  /* ===================== Time attack ===================== */
  function TimeRun(opts, emit) {
    opts = opts || {};
    this.emit = emit || function () {};
    this.lowAge = !!opts.lowAge;
    this.hero = clamp(Number(opts.hero) || 0, 0, HEROES.length - 1);
    this.difficulty = clamp(Number(opts.difficulty) || 0, 0, DIFF.length - 1);
    this.rng = Q.makeRng((opts.seed || Date.now()) >>> 0);
    this.history = [];
    this.remainingMs = 60000;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.questionIndex = 0;
    this.tier = 1;
    this.phase = 'question';
    this.finished = false;
    this.paused = false;
    this.maskIndex = 0xff;
    this.lockIndex = 0xff;
    this.lockOpen = false;
    this.swapAtMs = 0;
    this.swapDone = false;
    this.questionElapsedMs = 0;
    this.feedbackMs = 0;
    this.lastCorrect = -1;
    this.lastWrong = -1;
    this.current = null;
    this.nextQuestion();
  }

  TimeRun.prototype.nextQuestion = function () {
    this.tier = Math.min(4, 1 + Math.floor(this.questionIndex / 6));
    if (this.lowAge && this.tier > 1) this.tier--;
    this.current = Q.generate(this.tier, this.lowAge, this.rng, this.history);
    if (this.history.length >= 4) this.history.shift();
    this.history.push(this.current);
    this.questionIndex++;
    this.phase = 'question';
    this.maskIndex = 0xff;
    this.lockIndex = 0xff;
    this.lockOpen = false;
    this.swapAtMs = 0;
    this.swapDone = false;
    this.questionElapsedMs = 0;
    this.feedbackMs = 0;
    this.lastCorrect = -1;
    this.lastWrong = -1;
    if (this.lowAge) {
      this.emit('question', { run: this, question: this.current });
      return;
    }
    if (this.combo >= 4) this.maskIndex = this.rngBelow(3);
    if (this.combo >= 8) this.lockIndex = this.pickOther(this.maskIndex);
    if (this.combo >= 12) this.swapAtMs = 1200;
    this.emit('question', { run: this, question: this.current });
  };

  TimeRun.prototype.rngBelow = function (bound) { return this.rng.below(bound); };

  TimeRun.prototype.pickOther = function (avoid) {
    var candidates = [];
    for (var i = 0; i < 3; i++) {
      if (i !== avoid) candidates.push(i);
    }
    if (!candidates.length) return 0xff;
    return candidates[this.rngBelow(candidates.length)];
  };

  TimeRun.prototype.shuffleOptions = function () {
    var q = this.current;
    for (var i = 2; i > 0; i--) {
      var j = this.rngBelow(i + 1);
      var tmp = q.options[i];
      q.options[i] = q.options[j];
      q.options[j] = tmp;
    }
    for (var k = 0; k < 3; k++) {
      if (q.options[k] === q.answer) q.correctIndex = k;
    }
  };

  TimeRun.prototype.isHidden = function (index) {
    return this.phase === 'question' && this.maskIndex !== 0xff && index === this.maskIndex;
  };

  TimeRun.prototype.isLocked = function (index) {
    return this.phase === 'question' && this.lockIndex !== 0xff && index === this.lockIndex && !this.lockOpen;
  };

  TimeRun.prototype.choose = function (index) {
    if (this.paused || this.finished || this.phase !== 'question') return 'locked';
    if (this.lockIndex !== 0xff && index === this.lockIndex && !this.lockOpen) {
      this.lockOpen = true;
      this.emit('unlock', { run: this });
      return 'unlock';
    }
    this.lastCorrect = this.current.correctIndex;
    if (index === this.current.correctIndex) {
      this.combo++;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;
      this.correctCount++;
      var points = 10 + Math.min(10, this.combo) * 2;
      if (this.maskIndex !== 0xff || this.lockIndex !== 0xff) points += 5;
      this.score += points;
      this.lastWrong = -1;
      this.feedbackMs = 420;
      this.phase = 'feedback';
      this.emit('correct', { run: this, points: points });
      return 'correct';
    }
    this.combo = 0;
    this.wrongCount++;
    this.lastWrong = index;
    this.maskIndex = 0xff;
    this.lockIndex = 0xff;
    this.lockOpen = false;
    this.feedbackMs = 760;
    this.phase = 'feedback';
    if (this.remainingMs <= 3000) {
      this.finish();
      this.emit('wrong', { run: this, chosen: index });
      return 'wrong';
    }
    this.remainingMs -= 3000;
    this.emit('wrong', { run: this, chosen: index });
    return 'wrong';
  };

  TimeRun.prototype.tick = function (dt) {
    if (this.paused || this.finished) return;
    dt = Math.max(0, Math.min(dt, 120));
    if (dt >= this.remainingMs) {
      this.remainingMs = 0;
      this.finish();
      return;
    }
    this.remainingMs -= dt;

    if (this.phase === 'feedback') {
      if (dt >= this.feedbackMs) this.nextQuestion();
      else this.feedbackMs -= dt;
      return;
    }

    if (this.phase === 'question') {
      this.questionElapsedMs += dt;
      if (this.swapAtMs > 0 && !this.swapDone && this.questionElapsedMs >= this.swapAtMs) {
        this.swapDone = true;
        this.shuffleOptions();
        this.emit('swap', { run: this });
      }
    }
  };

  TimeRun.prototype.finish = function () {
    if (this.finished) return;
    this.finished = true;
    this.phase = 'finished';
    this.remainingMs = 0;
    this.emit('timeFinish', {
      score: this.score,
      correct: this.correctCount,
      wrong: this.wrongCount,
      bestCombo: this.bestCombo,
      hero: this.hero,
      difficulty: this.difficulty,
    });
  };

  TimeRun.prototype.pause = function () {
    if (this.finished) return;
    this.paused = true;
    this.emit('paused', { run: this });
  };

  TimeRun.prototype.resume = function () {
    this.paused = false;
    this.emit('resumed', { run: this });
  };

  MG.Battle = Battle;
  MG.TimeRun = TimeRun;
  MG.BATTLE_CONST = {
    GAUGE_MAX: GAUGE_MAX,
    CRIT_MS: CRIT_MS,
    BEAM_MS: BEAM_MS,
    BEAM_LEAD_MS: BEAM_LEAD_MS,
    BEAM_INTERVAL_MS: BEAM_INTERVAL_MS,
    BEAM_PERFECT_MS: BEAM_PERFECT_MS,
    BEAM_WINDOW_MS: BEAM_WINDOW_MS,
    BEAM_WIN_HITS: BEAM_WIN_HITS,
    ULT_TAIL_MS: ULT_TAIL_MS,
    ULT_DEFS: ULT_DEFS,
  };
})();
