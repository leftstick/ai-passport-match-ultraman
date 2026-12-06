/* Battle screen rendering, QTE widgets, and run flow. */
window.MG = window.MG || {};

(function () {
  var UI = MG.UI;
  var B = MG.BATTLE_CONST;
  var $ = function (id) { return document.getElementById(id); };
  var dom = null;
  var qte = null;
  var noticeTimer = 0;

  function cacheDom() {
    if (dom) return;
    dom = {
      screen: $('screen-battle'),
      stageName: $('battle-stage-name'),
      monsterName: $('battle-monster-name'),
      clock: $('battle-clock'),
      heroHpLabel: $('hero-hp-label'),
      monsterHpLabel: $('monster-hp-label'),
      score: $('battle-score'),
      combo: $('battle-combo'),
      heroImg: $('battle-hero-img'),
      monsterImg: $('battle-monster-img'),
      heroTag: $('battle-hero-tag'),
      monsterTag: $('battle-monster-tag'),
      heroFill: $('hero-hp-fill'),
      monsterFill: $('monster-hp-fill'),
      gaugeWrap: $('gauge-wrap'),
      gaugeFill: $('gauge-fill'),
      gaugeLabel: $('gauge-label'),
      panel: $('question-panel'),
      qText: $('q-text'),
      qProgress: $('q-progress'),
      qTimer: $('q-timer'),
      options: $('options'),
      hint: $('btn-hint'),
      ultimate: $('btn-ultimate'),
      qteOverlay: $('qte-overlay'),
      qteCard: $('qte-card'),
      notice: $('battle-notice'),
      arena: $('arena'),
      popup: $('popup-layer'),
    };
  }

  function hearts(hp, max) {
    var out = '';
    for (var i = 0; i < max; i++) out += i < hp ? '♥' : '♡';
    return out;
  }

  function heroPose(index, pose) {
    if (dom) dom.heroImg.src = MG.heroSprite(index, pose);
  }

  function monsterPose(index, pose) {
    if (dom) dom.monsterImg.src = MG.monsterSprite(index, pose);
  }

  function popup(text, kind, side) {
    if (!dom) return;
    var el = document.createElement('div');
    el.className = 'damage-pop ' + (kind || '');
    el.textContent = text;
    el.style.left = (side === 'hero' ? 24 + Math.random() * 8 : 66 + Math.random() * 8) + '%';
    el.style.top = (side === 'hero' ? 48 : 34) + Math.random() * 10 + '%';
    dom.popup.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 900);
  }

  function shake() {
    if (!dom) return;
    dom.arena.classList.remove('shake');
    void dom.arena.offsetWidth;
    dom.arena.classList.add('shake');
    setTimeout(function () { dom.arena.classList.remove('shake'); }, 260);
  }

  function hitMonster() {
    if (!dom) return;
    dom.monsterImg.classList.remove('hit');
    void dom.monsterImg.offsetWidth;
    dom.monsterImg.classList.add('hit');
    setTimeout(function () { dom.monsterImg.classList.remove('hit'); }, 520);
  }

  function hitHero() {
    if (!dom) return;
    dom.heroImg.classList.remove('hit');
    void dom.heroImg.offsetWidth;
    dom.heroImg.classList.add('hit');
    setTimeout(function () { dom.heroImg.classList.remove('hit'); }, 520);
  }

  function lunge(who) {
    if (!dom) return;
    var img = who === 'hero' ? dom.heroImg : dom.monsterImg;
    var cls = who === 'hero' ? 'lunge-hero' : 'lunge-monster';
    img.classList.remove(cls);
    void img.offsetWidth;
    img.classList.add(cls);
    setTimeout(function () { img.classList.remove(cls); }, 520);
  }

  function notice(text, kind, ms) {
    if (!dom) return;
    dom.notice.textContent = text;
    dom.notice.className = 'battle-notice show ' + (kind || '');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { dom.notice.className = 'battle-notice'; }, ms || 1200);
  }

  function hideQte() {
    qte = null;
    if (dom) dom.qteOverlay.hidden = true;
  }

  function setBattleChrome(battle, session) {
    cacheDom();
    dom.screen.classList.remove('time-mode');
    dom.heroImg.className = '';
    dom.monsterImg.className = '';
    dom.popup.innerHTML = '';
    dom.panel.hidden = false;
    hideQte();

    var diff = MG.DIFFICULTIES[battle.difficulty];
    var stage = MG.STAGES[battle.stage];
    if (session.mode === 'campaign') {
      dom.stageName.textContent = (battle.stage + 1) + '. ' + stage.name;
    } else if (session.mode === 'endless') {
      dom.stageName.textContent = '无尽 · 第 ' + session.wave + ' 关';
    } else if (session.mode === 'hundred') {
      dom.stageName.textContent = '百减 · 第 ' + session.wave + ' 战';
    } else if (session.mode === 'gauntlet') {
      dom.stageName.textContent = '三连战 · 第 ' + session.wave + ' 战';
    } else {
      dom.stageName.textContent = stage.name;
    }
    dom.monsterName.textContent = stage.monsterName + ' · ' + diff.name;
    dom.heroTag.textContent = MG.HEROES[battle.hero].short;
    dom.monsterTag.textContent = stage.monsterName;
    dom.heroImg.src = MG.heroSprite(battle.hero, 'idle');
    dom.monsterImg.src = MG.monsterSprite(battle.monster, 'idle');
    dom.heroHpLabel.textContent = hearts(battle.heroHp, battle.heroHpMax);
    dom.monsterHpLabel.textContent = 'HP ' + battle.monsterHp + '/' + battle.monsterHpMax;
    dom.heroFill.style.width = '100%';
    dom.monsterFill.style.width = '100%';
    dom.score.textContent = battle.score;
    dom.combo.textContent = '';
    dom.gaugeFill.style.width = '0%';
    dom.gaugeLabel.textContent = '必杀 0/20';
    dom.gaugeWrap.classList.remove('full');
    dom.clock.className = 'battle-clock';
    document.documentElement.style.setProperty('--accent', MG.HEROES[battle.hero].accent);
    MG.UI.preloadHero(battle.hero);
    MG.UI.preloadMonster(battle.monster);
    MG.Save.seenHero(battle.hero);
    MG.Save.seenMonster(battle.monster);
  }

  /* ---------- Question rendering ---------- */
  function renderQuestion(battle) {
    cacheDom();
    var q = battle.question;
    dom.qText.textContent = q.text;
    dom.qProgress.textContent = (battle.mode === 'hundred' ? '百减 · ' : '') +
      '第 ' + battle.questionIndex + ' 题' + (battle.assistActive ? ' · 辅助' : '');
    dom.options.innerHTML = '';
    q.options.forEach(function (value, index) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.textContent = value;
      btn.addEventListener('click', function () {
        if (battle.phase !== 'question' || battle.answerLocked || battle.paused) return;
        MG.AudioFX.play('tap');
        battle.choose(index);
        paintBattleAnswer(battle, index);
      });
      dom.options.appendChild(btn);
    });
    dom.hint.disabled = battle.hintUsed || battle.phase !== 'question';
    dom.ultimate.disabled = !battle.canUltimate();
    dom.panel.hidden = false;
    hideQte();
  }

  function paintBattleAnswer(battle, chosen) {
    var buttons = dom.options.querySelectorAll('.option-btn');
    buttons.forEach(function (btn, index) {
      btn.disabled = true;
      btn.classList.remove('correct', 'wrong', 'masked', 'locked');
      if (index === battle.reveal) btn.classList.add('correct');
      else if (index === chosen) btn.classList.add('wrong');
    });
  }

  function renderTimeQuestion(run) {
    cacheDom();
    var q = run.current;
    dom.qText.textContent = q.text;
    dom.qProgress.textContent = '第 ' + run.questionIndex + ' 题 · 难度 ' + run.tier;
    dom.options.innerHTML = '';
    q.options.forEach(function (value, index) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.textContent = value;
      if (run.isHidden(index)) { btn.className += ' masked'; btn.textContent = ''; }
      if (run.isLocked(index)) btn.className += ' locked';
      btn.addEventListener('click', function () {
        if (run.finished || run.phase !== 'question' || run.paused) return;
        MG.AudioFX.play('tap');
        var result = run.choose(index);
        if (result === 'unlock') {
          MG.AudioFX.play('guard');
          renderTimeQuestion(run);
          notice('冰冻选项已解除，再点一次作答', 'gold', 1100);
        } else {
          paintTimeAnswer(run);
        }
      });
      dom.options.appendChild(btn);
    });
    dom.hint.disabled = true;
    dom.ultimate.disabled = true;
    dom.panel.hidden = false;
    hideQte();
  }

  function paintTimeAnswer(run) {
    var buttons = dom.options.querySelectorAll('.option-btn');
    buttons.forEach(function (btn, index) {
      btn.disabled = true;
      btn.classList.remove('masked', 'locked');
      if (index === run.lastCorrect) btn.classList.add('correct');
      else if (index === run.lastWrong) btn.classList.add('wrong');
    });
  }

  /* ---------- Critical QTE ---------- */
  function buildCritQte(battle) {
    cacheDom();
    var w = battle.critWindowEffective;
    var c = battle.critCenter;
    dom.qteCard.innerHTML =
      '<div class="qte-head"><div class="qte-title">暴击时刻!</div>' +
      '<div class="qte-sub">看准金色区域点击</div></div>' +
      '<div class="crit-track" id="crit-track">' +
      '<div class="crit-perfect" id="crit-perfect"></div>' +
      '<div class="crit-zone" id="crit-zone"></div>' +
      '<div class="crit-marker" id="crit-marker"></div>' +
      '</div>' +
      '<div class="crit-meter"><span>0</span><span>中心亮区 = 完美暴击</span><span>100</span></div>' +
      '<button class="qte-btn" id="crit-btn">点击暴击</button>' +
      '<div class="qte-hint">命中金色区域 2 点伤害 · 完美暴击 3 点伤害</div>';
    var zone = $('crit-zone');
    var perfect = $('crit-perfect');
    zone.style.left = (c - w / 2) + '%';
    zone.style.width = w + '%';
    perfect.style.left = (c - w / 4) + '%';
    perfect.style.width = (w / 2) + '%';
    qte = { type: 'crit', marker: $('crit-marker') };
    $('crit-btn').addEventListener('click', function () { battle.pressCrit(); });
    $('crit-track').addEventListener('pointerdown', function () { battle.pressCrit(); });
    dom.qteOverlay.hidden = false;
  }

  /* ---------- Guard QTE ---------- */
  function buildGuardQte(battle) {
    cacheDom();
    var up = battle.guardDir === 0;
    dom.qteCard.innerHTML =
      '<div class="qte-head"><div class="qte-title">怪兽偷袭!</div>' +
      '<div class="qte-sub">1.1 秒内选择格挡方向</div></div>' +
      '<div class="qte-hint" style="font-size:14px;color:#ffd166;margin:8px 0 2px">' +
      (up ? '怪兽从上方扑来，向上格挡！' : '怪兽从下方扫来，向下格挡！') + '</div>' +
      '<div class="qte-dual">' +
      '<button class="qte-btn alt" data-guard="up">↑ 上挡</button>' +
      '<button class="qte-btn alt" data-guard="down">↓ 下挡</button>' +
      '</div>' +
      '<div class="qte-hint">格挡成功反击 1 点伤害</div>';
    qte = { type: 'guard' };
    dom.qteCard.querySelectorAll('[data-guard]').forEach(function (btn) {
      btn.addEventListener('click', function () { battle.pressGuard(btn.dataset.guard); });
    });
    dom.qteOverlay.hidden = false;
  }

  /* ---------- Ultimate QTE ---------- */
  var ULT_NAMES = [
    '赛罗集束光线', '斯特利姆光线', '梦比姆光线', '泽斯蒂姆光线', '泽佩利敖光线',
    '帝斯修姆光线', '皇家终结', '艾梅利姆光线', '银河十字光线', '斯派修姆光线',
    '雷霆胸章', '银河崛起', '泽佩利敖光线', '塞尔杰特光线', '螺旋光枪',
    '最终究极赛罗', '扎纳帝姆光线', 'M87 光线',
  ];

  function buildUltQte(battle) {
    cacheDom();
    var u = battle.ultimate;
    if (!u) return;
    var perfectPct = u.perfectMs * 2 / u.stepMs * 100;
    var windowPct = Math.min(100, u.windowMs * 2 / u.stepMs * 100);
    dom.qteCard.innerHTML =
      '<div class="qte-head"><div class="qte-title">必杀 · ' + (ULT_NAMES[battle.hero] || '光线') + '</div>' +
      '<div class="qte-sub" id="ult-prompt">看准亮区点击</div></div>' +
      '<div class="ult-track"><i id="ult-window"></i>' +
      '<div class="ult-marker" id="ult-marker"></div></div>' +
      '<div class="ult-steps" id="ult-steps"></div>' +
      (u.alternating
        ? '<div class="qte-dual"><button class="qte-btn alt" data-ult="up">↑ 上挑</button>' +
          '<button class="qte-btn alt" data-ult="down">↓ 下压</button></div>'
        : '<button class="qte-btn" data-ult="ok">释 放</button>') +
      '<div class="qte-hint">节奏命中造成伤害 · 中心亮区伤害更高</div>';
    // The window element lives inside the track.
    var track = dom.qteCard.querySelector('.ult-track');
    var win = $('ult-window');
    win.style.left = (55 - windowPct / 2) + '%';
    win.style.width = windowPct + '%';
    var perfect = document.createElement('i');
    perfect.style.left = (55 - perfectPct / 2) + '%';
    perfect.style.width = perfectPct + '%';
    perfect.style.background = 'rgba(255,245,200,0.55)';
    if (track) track.appendChild(perfect);

    var steps = $('ult-steps');
    for (var i = 0; i < u.steps; i++) {
      var pip = document.createElement('i');
      steps.appendChild(pip);
    }

    qte = { type: 'ultimate' };
    dom.qteCard.querySelectorAll('[data-ult]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        MG.AudioFX.play('tap');
        battle.pressUltimate(btn.dataset.ult);
      });
    });
    dom.qteOverlay.hidden = false;
  }

  /* ---------- Beam QTE ---------- */
  function buildBeamQte(battle) {
    cacheDom();
    dom.qteCard.innerHTML =
      '<div class="qte-head"><div class="qte-title">光线对决!</div>' +
      '<div class="qte-sub">接住 3 拍即可压制杰顿</div></div>' +
      '<div class="beam-clash"><span>杰顿</span><div class="forcebar"><i id="beam-force"></i></div><span>你</span></div>' +
      '<div class="beam-pips" id="beam-pips"></div>' +
      '<div class="beam-bar" id="beam-bar">' +
      '<div class="beam-zone" id="beam-zone"></div>' +
      '<div class="beam-playhead" id="beam-playhead"></div>' +
      '</div>' +
      '<div class="crit-meter"><span>3s 前奏</span><span>每 1.2s 一拍</span><span>8.4s</span></div>' +
      '<button class="qte-btn" id="beam-btn">发射光线</button>' +
      '<div class="qte-hint">白条进入金色区域时点击 · 完美判定 120ms</div>';
    var pips = $('beam-pips');
    for (var i = 0; i < 5; i++) pips.appendChild(document.createElement('i'));
    var bar = $('beam-bar');
    for (var b = 0; b < 5; b++) {
      var mark = document.createElement('div');
      mark.className = 'beam-beat';
      mark.style.left = (battle.beamBeatMs(b) / B.BEAM_MS * 100) + '%';
      bar.appendChild(mark);
    }
    qte = { type: 'beam' };
    $('beam-btn').addEventListener('click', function () {
      MG.AudioFX.play('tap');
      var result = battle.pressBeam();
      if (result === 'early') notice('太早了，等白条进入金区', 'gold', 900);
    });
    bar.addEventListener('pointerdown', function () {
      var result = battle.pressBeam();
      if (result === 'early') notice('太早了，等白条进入金区', 'gold', 900);
    });
    dom.qteOverlay.hidden = false;
  }

  /* ---------- Tutorial / result overlays ---------- */
  function showTutorial(kind) {
    var battle = UI.active;
    if (!battle || !(battle instanceof MG.Battle)) return;
    battle.pause();
    var html;
    if (kind === 'start') {      html = '<div class="ov-tutorial"><div class="ov-kicker">TUTORIAL 1 / 2</div>' +
        '<div class="ov-title">教程 · 答题</div>' +
        '<ul><li>点击下方任意答案直接作答。</li>' +
        '<li>答对后进入暴击判定，看准金色区域点击「暴击」。</li>' +
        '<li>连续答对会积攒必杀槽，槽满后点击「必杀」。</li>' +
        '<li>答错或超时会掉一颗心，连续答错会自动降低难度。</li></ul>' +
        '<div class="tut-note">触屏版本无需先选后确认</div>' +
        '<div class="ov-actions"><button class="primary-btn" data-ov="0">开始战斗</button></div></div>';
    } else {
      html = '<div class="ov-tutorial"><div class="ov-kicker">TUTORIAL 2 / 2</div>' +
        '<div class="ov-title">教程 · 追加攻击</div>' +
        '<ul><li>白条会从左向右扫过判定条。</li>' +
        '<li>白条进入金色区域时点击「暴击」。</li>' +
        '<li>中心更亮的区域是完美暴击，伤害更高。</li>' +
        '<li>没按或按偏仍会造成 1 点伤害，不会白答。</li></ul>' +
        '<div class="tut-note">现在试着打出第一次暴击</div>' +
        '<div class="ov-actions"><button class="primary-btn" data-ov="0">知道了</button></div></div>';
    }
    UI.overlay(html);
    UI.bindOverlayActions([{
      onClick: function () {
        UI.hideOverlay();
        if (UI.active === battle) battle.resume();
      },
    }]);
  }

  function showResult(opts) {
    var starsHtml = '';
    if (opts.stars != null) {
      starsHtml = '<div class="ov-stars">';
      for (var i = 0; i < 3; i++) {
        starsHtml += i < opts.stars ? '★' : '<span class="off">★</span>';
      }
      starsHtml += '</div>';
    }
    var face = opts.faceImg
      ? '<div class="ov-card-face"><img src="' + opts.faceImg + '" alt=""></div>' : '';
    var statsHtml = '';
    if (opts.stats && opts.stats.length) {
      statsHtml = '<div class="ov-stats">';
      opts.stats.forEach(function (stat) {
        statsHtml += '<div class="ov-stat"><b>' + stat.value + '</b><span>' + stat.label + '</span></div>';
      });
      statsHtml += '</div>';
    }
    var actionsHtml = '<div class="ov-actions">';
    opts.actions.forEach(function (action, index) {
      actionsHtml += '<button class="' + (action.primary ? 'primary-btn' : 'ghost-btn') +
        '" data-ov="' + index + '">' + action.label + '</button>';
    });
    actionsHtml += '</div>';
    UI.overlay('<div class="ov-kicker">' + (opts.kicker || 'RESULT') + '</div>' +
      '<div class="ov-title ' + (opts.titleClass || '') + '">' + opts.title + '</div>' +
      (opts.sub ? '<div class="ov-sub">' + opts.sub + '</div>' : '') +
      face + starsHtml + statsHtml + actionsHtml);
    UI.bindOverlayActions(opts.actions.map(function (action) {
      return {
        onClick: function () {
          UI.hideOverlay();
          action.onClick();
        },
      };
    }));
  }

  function coinsFor(stars, boss) {
    var coins = 10 + stars * 8;
    if (boss) coins *= 2;
    return Math.min(250, coins);
  }

  function awardBadge(key, name) {
    var save = MG.Save.data;
    if (save.badges[key]) return false;
    save.badges[key] = true;
    MG.Save.save();
    UI.toast('获得徽章：' + name, 2200);
    MG.AudioFX.play('unlock');
    return true;
  }

  function checkBadges(result, session, context) {
    var save = MG.Save.data;
    if (context.clear) {
      if (result.wrong === 0 && result.heroHp === result.heroHpMax) awardBadge('flawless', '无伤通关');
      if (result.bestCombo >= 8) awardBadge('combo', '连击高手');
      if (session.mode === 'endless' && session.wave >= 5) awardBadge('endless', '无尽五战');
      if (context.allClear) awardBadge('allclear', '全关制霸');
      if (save.stars.every(function (s) { return s >= 3; })) awardBadge('threestar', '三星收藏');
    }
    if (context.time && result.score >= 300) awardBadge('time', '限时猎手');
  }

  /* ---------- Run flow ---------- */
  UI.startSession = function (mode, stage) {
    if (mode === 'time') {
      UI.startTimeRun();
      return;
    }
    var session = {
      mode: mode,
      stage: stage || 0,
      wave: 1,
      scoreBonusPct: 0,
      carryScore: 0,
      carryHp: null,
      runCorrect: 0,
      runWrong: 0,
      stageStartHp: null,
      stageStartScore: 0,
    };
    if (mode === 'campaign') {
      session.stage = stage || 0;
    } else if (mode === 'gauntlet') {
      session.stage = 6;
    } else {
      session.stage = 0;
    }
    UI.session = session;
    UI.showScreen('battle');
    UI.runBattle(session);
  };

  UI.runBattle = function (session) {
    var save = MG.Save.data;
    var opts = {
      mode: session.mode,
      stage: session.stage,
      wave: session.wave,
      hero: save.hero,
      difficulty: save.difficulty,
      hundred: session.mode === 'hundred',
      lowAge: !!save.lowAge,
      score: session.carryScore || 0,
      scoreBonusPct: session.scoreBonusPct || 0,
      heroHp: session.carryHp,
      seed: (Date.now() ^ (session.wave * 7919) ^ (session.stage * 131)) >>> 0,
    };
    session.stageStartHp = opts.heroHp == null ? null : opts.heroHp;
    session.stageStartScore = opts.score || 0;
    var battle = new MG.Battle(opts, battleEmit);
    UI.active = battle;
    setBattleChrome(battle, session);
    renderQuestion(battle);
    if (session.mode === 'campaign' && battle.stage <= 1) {
      setTimeout(function () {
        if (UI.active === battle && UI.screen === 'battle') showTutorial('start');
      }, 380);
    }
  };

  UI.startTimeRun = function () {
    var save = MG.Save.data;
    cacheDom();
    dom.screen.classList.add('time-mode');
    dom.stageName.textContent = '限时猎手';
    dom.monsterName.textContent = '60 秒 · 连击越高干扰越强';
    dom.heroTag.textContent = MG.HEROES[save.hero].short;
    dom.monsterTag.textContent = '时间';
    dom.heroImg.src = MG.heroSprite(save.hero, 'idle');
    dom.monsterImg.src = MG.monsterSprite(8, 'idle');
    dom.heroImg.className = '';
    dom.monsterImg.className = '';
    dom.popup.innerHTML = '';
    dom.panel.hidden = false;
    hideQte();
    document.documentElement.style.setProperty('--accent', MG.HEROES[save.hero].accent);
    MG.Save.seenMonster(8);
    MG.UI.preloadHero(save.hero);
    MG.UI.preloadMonster(8);

    var run = new MG.TimeRun({ hero: save.hero, difficulty: save.difficulty, lowAge: !!save.lowAge }, timeEmit);
    UI.active = run;
    UI.session = null;
    UI.showScreen('battle');
    renderTimeQuestion(run);
  };

  /* ---------- Battle events ---------- */
  function battleEmit(type, data) {
    var battle = UI.active;
    if (!battle) return;
    switch (type) {
      case 'question':
        renderQuestion(battle);
        break;
      case 'correct':
        MG.AudioFX.play('correct');
        heroPose(battle.hero, battle.combo >= 2 ? 'fight' : 'kick');
        notice('答对！+' + data.gain, 'gold', 900);
        break;
      case 'wrong':
        MG.AudioFX.play('wrong');
        heroPose(battle.hero, 'guard');
        monsterPose(battle.monster, 'roar');
        notice(data.timeout ? '超时！' : '答错了！', 'red', 1000);
        popup(data.timeout ? 'TIME' : 'MISS', 'red', 'monster');
        paintBattleAnswer(battle, data.chosen);
        break;
      case 'criticalStart':
        buildCritQte(battle);
        break;
      case 'critResult':
        hideQte();
        if (data.hit) {
          MG.AudioFX.play(data.perfect ? 'perfect' : 'crit');
          heroPose(battle.hero, battle.combo % 2 === 0 ? 'beam' : 'kick');
          lunge('hero');
          hitMonster();
          monsterPose(battle.monster, 'hurt');
          popup('-' + data.damage, data.perfect ? 'gold' : '', 'monster');
          if (data.perfect) notice('完美暴击！', 'gold', 1100);
        } else {
          MG.AudioFX.play('miss');
          monsterPose(battle.monster, 'roar');
          popup('-1', '', 'monster');
          notice('暴击未命中，仍造成 1 点伤害', '', 1200);
        }
        break;
      case 'guardStart':
        buildGuardQte(battle);
        break;
      case 'guardBlock':
        hideQte();
        MG.AudioFX.play('guard');
        heroPose(battle.hero, 'guard');
        monsterPose(battle.monster, 'hurt');
        popup('-1', 'cyan', 'monster');
        notice('格挡成功！反击 1 点', 'gold', 1100);
        break;
      case 'guardFail':
        hideQte();
        MG.AudioFX.play('wrong');
        heroPose(battle.hero, 'guard');
        notice('格挡失败！', 'red', 1000);
        break;
      case 'shield':
        popup('护盾', 'cyan', 'hero');
        notice('被动护盾挡下这次伤害', 'gold', 1100);
        break;
      case 'heroDamage':
        hitHero();
        shake();
        popup('-1', 'red', 'hero');
        break;
      case 'enemyStart':
        heroPose(battle.hero, 'guard');
        monsterPose(battle.monster, battle.missStreak % 2 ? 'attack' : 'charge');
        lunge('monster');
        break;
      case 'ultimateStart':
        buildUltQte(battle);
        MG.AudioFX.play('ultimate');
        heroPose(battle.hero, 'charge');
        notice('必杀释放！', 'gold', 1200);
        break;
      case 'ultimateJudge':
        MG.AudioFX.play(data.judge === 'miss' ? 'miss' : (data.judge === 'perfect' ? 'perfect' : 'crit'));
        if (data.judge !== 'miss') {
          heroPose(battle.hero, 'beam');
          lunge('hero');
          hitMonster();
          monsterPose(battle.monster, 'hurt');
          popup(data.judge === 'perfect' ? 'PERFECT' : 'HIT', data.judge === 'perfect' ? 'gold' : 'cyan', 'monster');
        } else {
          notice('节奏没对上', '', 800);
        }
        break;
      case 'ultimateEnd':
        hideQte();
        heroPose(battle.hero, 'fight');
        break;
      case 'beamStart':
        buildBeamQte(battle);
        heroPose(battle.hero, 'beam');
        monsterPose(battle.monster, 'charge');
        notice('光线对决！接住 3 拍', 'gold', 1600);
        break;
      case 'beamJudge':
        MG.AudioFX.play(data.judge === 'miss' ? 'beamMiss' : 'beam');
        if (data.judge === 'perfect') popup('PERFECT', 'gold', 'monster');
        else if (data.judge === 'hit') popup('HIT', 'cyan', 'monster');
        else popup('MISS', 'red', 'hero');
        break;
      case 'beamWin':
        MG.AudioFX.play('win');
        notice('光线压制成功！', 'gold', 1800);
        break;
      case 'beamLose':
        MG.AudioFX.play('lose');
        notice('光线被压制！怪兽还剩 2 点血', 'red', 1700);
        break;
      case 'ko':
        hideQte();
        heroPose(battle.hero, 'victory');
        monsterPose(battle.monster, 'hurt');
        dom.monsterImg.classList.add('ko');
        shake();
        MG.AudioFX.play('win');
        break;
      case 'tutorial':
        showTutorial(data.kind);
        break;
      case 'hint':
        notice(data.text, 'gold', 2600);
        break;
      case 'stageClear':
        handleStageClear(data);
        break;
      case 'defeat':
        handleDefeat(data);
        break;
      default:
        break;
    }
  }

  /* ---------- Time attack events ---------- */
  function timeEmit(type, data) {
    var run = UI.active;
    if (!run) return;
    switch (type) {
      case 'question':
        renderTimeQuestion(run);
        break;
      case 'correct':
        MG.AudioFX.play('correct');
        heroPose(run.hero, 'kick');
        monsterPose(8, 'hurt');
        paintTimeAnswer(run);
        break;
      case 'wrong':
        MG.AudioFX.play('wrong');
        heroPose(run.hero, 'guard');
        monsterPose(8, 'roar');
        paintTimeAnswer(run);
        notice('答错 -3 秒', 'red', 900);
        break;
      case 'unlock':
        break;
      case 'swap':
        renderTimeQuestion(run);
        notice('怪兽把选项换位了！', 'gold', 1000);
        break;
      case 'timeFinish':
        handleTimeFinish(data);
        break;
      default:
        break;
    }
  }

  /* ---------- Outcome handlers ---------- */
  function handleStageClear(result) {
    var session = UI.session;
    if (!session) return;
    session.runCorrect += result.correct;
    session.runWrong += result.wrong;
    var coins = coinsFor(result.stars, result.boss);
    var first = false;
    if (session.mode === 'campaign') {
      first = MG.Save.recordClear(result.stage, result.stars, coins);
    } else {
      MG.Save.addCoins(coins);
    }
    var save = MG.Save.data;
    var allClear = save.cleared.every(function (v) { return v; });
    checkBadges(result, session, { clear: true, allClear: allClear });

    var stats = [
      { label: '得分', value: result.score },
      { label: '答对', value: result.correct },
      { label: '平均', value: (result.averageMs / 1000).toFixed(1) + 's' },
    ];
    var sub = session.mode === 'campaign'
      ? (first ? '首次通关 +' + coins + ' 金币' : '已通关 · 星级取最高')
      : '本波奖励 +' + coins + ' 金币';

    if (session.mode === 'campaign') {
      if (result.stage >= 8) {
        showResult({
          kicker: 'CAMPAIGN COMPLETE',
          title: '周目完成！',
          titleClass: 'gold',
          sub: '九关战役全部通关，已解锁无尽与图鉴收集。',
          stars: result.stars,
          stats: stats,
          actions: [
            { label: '返回首页', primary: true, onClick: function () { UI.active = null; UI.showScreen('home'); } },
            { label: '重玩第 9 关', onClick: function () { UI.startSession('campaign', 8); } },
          ],
        });
      } else {
        showResult({
          kicker: 'STAGE CLEAR',
          title: '第 ' + (result.stage + 1) + ' 关完成',
          sub: sub,
          stars: result.stars,
          stats: stats,
          actions: [
            { label: '下一关', primary: true, onClick: function () { UI.startSession('campaign', result.stage + 1); } },
            { label: '返回关卡', onClick: function () { UI.showScreen('stages'); } },
            { label: '返回首页', onClick: function () { UI.showScreen('home'); } },
          ],
        });
      }
      return;
    }

    if (session.mode === 'endless' || session.mode === 'hundred') {
      session.carryScore = result.score;
      session.carryHp = null;
      var bestKey = session.mode === 'endless' ? 'bestEndless' : 'bestHundred';
      var best = Math.max(save[bestKey] || 0, result.score);
      save[bestKey] = best;
      MG.Save.save();
      showResult({
        kicker: session.mode === 'endless' ? 'ENDLESS' : 'HUNDRED',
        title: '第 ' + session.wave + ' 波完成',
        sub: sub,
        stars: result.stars,
        stats: stats,
        actions: [
          { label: '继续挑战 +10% 分数', primary: true, onClick: function () { continueWaves(); } },
          { label: '收手结算', onClick: function () { showRunSummary(result); } },
        ],
      });
      return;
    }

    if (session.mode === 'gauntlet') {
      if (result.stage >= 8) {
        showResult({
          kicker: 'GAUNTLET COMPLETE',
          title: '三连战达成！',
          titleClass: 'gold',
          sub: '第 7~9 关连续三场全部通过。',
          stars: result.stars,
          stats: stats,
          actions: [
            { label: '返回首页', primary: true, onClick: function () { UI.showScreen('home'); } },
            { label: '再来一次', onClick: function () { UI.startSession('gauntlet', 0); } },
          ],
        });
      } else {
        session.carryHp = result.heroHp;
        session.carryScore = result.score;
        session.wave++;
        session.stage++;
        showResult({
          kicker: 'WAVE CLEAR',
          title: '第 ' + (session.wave - 1) + ' 战胜利',
          sub: '生命与分数继承到下一战',
          stars: result.stars,
          stats: stats,
          actions: [
            { label: '继续下一战', primary: true, onClick: function () { UI.runBattle(session); } },
            { label: '退出', onClick: function () { UI.showScreen('home'); } },
          ],
        });
      }
    }
  }

  function continueWaves() {
    var session = UI.session;
    if (!session) return;
    session.wave++;
    session.stage = (session.stage + 1) % MG.STAGES.length;
    session.scoreBonusPct += 10;
    session.carryScore = session.carryScore || 0;
    session.carryHp = null;
    UI.runBattle(session);
  }

  function showRunSummary(lastResult) {
    var session = UI.session;
    var total = lastResult.score;
    var correct = session.runCorrect;
    var wrong = session.runWrong;
    var bestKey = session.mode === 'endless' ? 'bestEndless' : 'bestHundred';
    var best = MG.Save.data[bestKey] || 0;
    showResult({
      kicker: session.mode === 'endless' ? 'ENDLESS RESULT' : 'HUNDRED RESULT',
      title: session.mode === 'endless' ? '无尽挑战结束' : '百减挑战结束',
      sub: '最高分 ' + best,
      stats: [
        { label: '总分', value: total },
        { label: '答对', value: correct },
        { label: '答错', value: wrong },
      ],
      actions: [
        { label: '再来一局', primary: true, onClick: function () { UI.startSession(session.mode, 0); } },
        { label: '返回首页', onClick: function () { UI.showScreen('home'); } },
      ],
    });
  }

  function handleDefeat(result) {
    MG.AudioFX.play('lose');
    hideQte();
    heroPose(result.hero, 'guard');
    notice('挑战失败', 'red', 1400);
    var session = UI.session;
    var stats = [
      { label: '得分', value: result.score },
      { label: '答对', value: result.correct },
      { label: '答错', value: result.wrong },
    ];
    var actions = [];
    actions.push({
      label: '重试本关',
      primary: true,
      onClick: function () {
        if (session.mode === 'campaign') {
          UI.startSession('campaign', session.stage);
        } else {
          session.carryScore = session.stageStartScore || 0;
          session.carryHp = session.stageStartHp;
          UI.runBattle(session);
        }
      },
    });
    actions.push({ label: '返回首页', onClick: function () { UI.showScreen('home'); } });
    showResult({
      kicker: 'DEFEAT',
      title: '挑战失败',
      titleClass: 'red',
      sub: '血量耗尽。已获得的星级和金币不会丢失。',
      stats: stats,
      actions: actions,
    });
  }

  function handleTimeFinish(result) {
    var save = MG.Save.data;
    var isBest = result.score > save.bestTime;
    if (isBest) save.bestTime = result.score;
    var coins = Math.floor(result.score / 10);
    if (coins > 0) MG.Save.addCoins(coins);
    MG.Save.save();
    checkBadges(result, { mode: 'time', wave: 1 }, { time: true });
    showResult({
      kicker: 'TIME ATTACK',
      title: '限时结束',
      titleClass: 'gold',
      sub: (isBest ? '新纪录！' : '历史最高 ' + save.bestTime) + (coins > 0 ? ' · +' + coins + ' 金币' : ''),
      stats: [
        { label: '得分', value: result.score },
        { label: '答对', value: result.correct },
        { label: '最高连击', value: result.bestCombo },
      ],
      actions: [
        { label: '再来一局', primary: true, onClick: function () { UI.startTimeRun(); } },
        { label: '返回首页', onClick: function () { UI.showScreen('home'); } },
      ],
    });
  }

  /* ---------- Pause ---------- */
  UI.openPause = function () {
    var active = UI.active;
    if (!active) return;
    active.pause();
    var isTime = active instanceof MG.TimeRun;
    var html = '<div class="ov-kicker">PAUSE</div><div class="ov-title">暂停</div>' +
      '<div class="ov-sub">' + (isTime ? '倒计时已暂停' : '答题计时已暂停') + '</div>' +
      '<div class="ov-actions">' +
      '<button class="primary-btn" data-ov="0">继续</button>' +
      (isTime ? '<button class="ghost-btn" data-ov="2">结束本局</button>' :
        '<button class="ghost-btn" data-ov="1">重新开始本关</button>') +
      '<button class="ghost-btn" data-ov="3">返回首页</button>' +
      '</div>';
    UI.overlay(html);
    UI.bindOverlayActions([
      { onClick: function () { UI.hideOverlay(); active.resume(); } },
      {
        onClick: function () {
          UI.hideOverlay();
          var session = UI.session;
          if (!session) return;
          session.carryScore = session.stageStartScore || 0;
          session.carryHp = session.stageStartHp;
          UI.runBattle(session);
        },
      },
      {
        onClick: function () {
          UI.hideOverlay();
          if (active instanceof MG.TimeRun) active.finish();
        },
      },
      {
        onClick: function () {
          UI.hideOverlay();
          UI.active = null;
          UI.showScreen('home');
        },
      },
    ]);
  };

  /* ---------- Per-frame sync ---------- */
  function syncBattle(battle) {
    if (UI.screen !== 'battle') return;
    dom.heroHpLabel.textContent = hearts(battle.heroHp, battle.heroHpMax);
    dom.heroFill.style.width = (battle.heroHp / battle.heroHpMax * 100) + '%';
    dom.monsterHpLabel.textContent = 'HP ' + battle.monsterHp + '/' + battle.monsterHpMax;
    dom.monsterFill.style.width = (battle.monsterHp / battle.monsterHpMax * 100) + '%';
    dom.score.textContent = battle.score;
    dom.combo.textContent = battle.combo > 1 ? 'x' + battle.combo + ' 连击' : '';
    var gaugePct = battle.gauge / B.GAUGE_MAX * 100;
    dom.gaugeFill.style.width = gaugePct + '%';
    dom.gaugeWrap.classList.toggle('full', battle.gauge >= B.GAUGE_MAX);
    dom.gaugeLabel.textContent = battle.gauge >= B.GAUGE_MAX ? '必杀就绪!' : '必杀 ' + battle.gauge + '/' + B.GAUGE_MAX;
    dom.hint.disabled = battle.hintUsed || battle.phase !== 'question';
    dom.ultimate.disabled = !battle.canUltimate();

    var clockText = '';
    var danger = false;
    if (battle.phase === 'question') {
      clockText = (battle.questionRemainingMs / 1000).toFixed(1) + 's';
      danger = battle.questionRemainingMs <= 3000;
    } else if (battle.phase === 'critical') clockText = '暴击';
    else if (battle.phase === 'guard') clockText = '格挡';
    else if (battle.phase === 'ultimate') clockText = '必杀';
    else if (battle.phase === 'beam') clockText = '对拼';
    else if (battle.phase === 'clear') clockText = 'KO';
    else if (battle.phase === 'over') clockText = '失败';
    else if (battle.phase === 'done') clockText = '结算';
    else clockText = '--';
    dom.clock.textContent = clockText;
    dom.clock.classList.toggle('danger', danger);
    dom.qTimer.textContent = battle.phase === 'question'
      ? (battle.questionRemainingMs / 1000).toFixed(1) + 's' : '';

    if (qte) {
      if (qte.type === 'crit' && qte.marker) {
        qte.marker.style.left = battle.critMarker + '%';
      } else if (qte.type === 'ultimate' && battle.ultimate) {
        var u = battle.ultimate;
        var marker = $('ult-marker');
        if (marker) marker.style.left = (u.stepElapsed / u.stepMs * 100) + '%';
        var prompt = $('ult-prompt');
        if (prompt) {
          if (u.step >= u.steps) prompt.textContent = '释放完成';
          else if (u.alternating) prompt.textContent = '第 ' + (u.step + 1) + '/' + u.steps + ' 拍 · ' + (u.step % 2 === 0 ? '上挑 ↑' : '下压 ↓');
          else prompt.textContent = '第 ' + (u.step + 1) + '/' + u.steps + ' 拍 · 看准亮区点击';
        }
        var pips = $('ult-steps');
        if (pips) {
          for (var i = 0; i < pips.children.length; i++) {
            pips.children[i].className = i < u.step ? 'done' : (i === u.step ? 'now' : '');
          }
        }
      } else if (qte.type === 'beam') {
        var playhead = $('beam-playhead');
        if (playhead) playhead.style.left = (battle.beamElapsed / B.BEAM_MS * 100) + '%';
        var zone = $('beam-zone');
        if (zone) {
          if (battle.beamNextBeat < 5) {
            var beatMs = battle.beamBeatMs(battle.beamNextBeat);
            zone.style.left = ((beatMs - B.BEAM_WINDOW_MS) / B.BEAM_MS * 100) + '%';
            zone.style.width = (B.BEAM_WINDOW_MS * 2 / B.BEAM_MS * 100) + '%';
            zone.style.display = 'block';
          } else {
            zone.style.display = 'none';
          }
        }
        var force = $('beam-force');
        if (force) force.style.width = battle.beamForce + '%';
        var beamPips = $('beam-pips');
        if (beamPips) {
          for (var b = 0; b < beamPips.children.length; b++) {
            var judge = battle.beamJudges[b];
            beamPips.children[b].className = judge || '';
          }
        }
      }
    }
  }

  function syncTime(run) {
    if (UI.screen !== 'battle') return;
    dom.clock.textContent = (run.remainingMs / 1000).toFixed(1) + 's';
    dom.clock.classList.toggle('danger', run.remainingMs <= 10000);
    dom.score.textContent = run.score;
    dom.combo.textContent = run.combo > 1 ? 'x' + run.combo + ' 连击' : '';
    dom.qTimer.textContent = '倒计时';
    var hazard = '';
    if (run.lockIndex !== 0xff && !run.lockOpen) hazard = ' · 冰冻';
    else if (run.maskIndex !== 0xff) hazard = ' · 烟雾';
    dom.qProgress.textContent = '第 ' + run.questionIndex + ' 题 · 难度 ' + run.tier + hazard;
  }

  UI.frame = function (dt) {
    var active = UI.active;
    if (!active) return;
    if (!active.paused) active.tick(dt);
    if (active instanceof MG.Battle) syncBattle(active);
    else if (active instanceof MG.TimeRun) syncTime(active);
  };
})();
