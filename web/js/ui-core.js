/* Menus, gallery, settings, and shared UI helpers. */
window.MG = window.MG || {};

MG.UI = (function () {
  var $ = function (id) { return document.getElementById(id); };
  var UI = {
    screen: 'home',
    selectedMode: 'campaign',
    selectedStage: 0,
    galleryTab: 'heroes',
    galleryHero: 0,
    galleryMonster: 0,
    session: null,
    active: null,
    overlayAction: null,
  };

  function screenEl(name) {
    return $('screen-' + name);
  }

  UI.showScreen = function (name) {
    UI.screen = name;
    if (name !== 'battle') UI.active = null;
    ['home', 'stages', 'battle', 'gallery', 'settings'].forEach(function (key) {
      var el = screenEl(key);
      if (el) el.classList.toggle('active', key === name);
    });
    if (name === 'home') UI.renderHome();
    if (name === 'stages') UI.renderStages();
    if (name === 'gallery') UI.renderGallery();
    if (name === 'settings') UI.renderSettings();
  };

  UI.toast = function (text, ms) {
    var el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(UI._toastTimer);
    UI._toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 1600);
  };

  UI.overlay = function (html) {
    var el = $('overlay');
    $('overlay-card').innerHTML = html;
    el.hidden = false;
  };

  UI.hideOverlay = function () {
    $('overlay').hidden = true;
  };

  UI.bindOverlayActions = function (actions) {
    var card = $('overlay-card');
    actions.forEach(function (action, index) {
      var btn = card.querySelector('[data-ov="' + index + '"]');
      if (btn) {
        btn.addEventListener('click', function () {
          MG.AudioFX.play('tap');
          action.onClick();
        });
      }
    });
  };

  UI.modeUnlocked = function (mode) {
    var save = MG.Save.data;
    if (mode === 'campaign' || mode === 'hundred') return true;
    if (mode === 'endless') return !!save.cleared[0];
    if (mode === 'gauntlet') return !!save.cleared[5];
    if (mode === 'time') return !!save.cleared[1];
    return true;
  };

  UI.modeLockHint = function (mode) {
    if (mode === 'endless') return '通关第 1 关解锁';
    if (mode === 'gauntlet') return '通关第 6 关解锁';
    if (mode === 'time') return '通关第 2 关解锁';
    return '';
  };

  UI.stageUnlocked = function (index) {
    return index === 0 || !!MG.Save.data.cleared[index - 1];
  };

  UI.startLabel = function (mode) {
    if (mode === 'campaign') return '选择关卡';
    if (mode === 'endless') return '开始无尽';
    if (mode === 'gauntlet') return '开始三连战';
    if (mode === 'time') return '开始限时';
    if (mode === 'hundred') return '开始百减';
    return '出 击';
  };

  UI.renderHome = function () {
    var save = MG.Save.data;
    var hero = MG.HEROES[save.hero] || MG.HEROES[0];
    var heroImg = $('home-hero-img');
    heroImg.src = MG.heroSprite(save.hero, 'idle');
    heroImg.alt = hero.name;
    $('home-hero-name').textContent = hero.name;
    $('home-hero-perk').textContent = hero.perkText;
    document.documentElement.style.setProperty('--accent', hero.accent);
    UI.preloadHero(save.hero);

    var dots = $('hero-dots');
    dots.innerHTML = '';
    MG.HEROES.forEach(function (h, index) {
      var dot = document.createElement('i');
      if (index === save.hero) dot.className = 'on';
      dots.appendChild(dot);
    });

    $('home-coins').textContent = save.coins;
    $('home-stars').textContent = MG.Save.totalStars();

    var grid = $('mode-grid');
    grid.innerHTML = '';
    MG.MODES.forEach(function (mode) {
      var unlocked = UI.modeUnlocked(mode.id);
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'mode-card' + (mode.id === UI.selectedMode ? ' selected' : '') + (unlocked ? '' : ' locked');
      card.dataset.mode = mode.id;
      var badge = '';
      if (mode.id === 'endless' && save.bestEndless > 0) badge = '<span class="m-badge">最高 ' + save.bestEndless + '</span>';
      if (mode.id === 'time' && save.bestTime > 0) badge = '<span class="m-badge">最高 ' + save.bestTime + '</span>';
      if (!unlocked) badge = '<span class="m-badge">未解锁</span>';
      card.innerHTML = '<span class="m-name">' + mode.name + '</span>' +
        '<span class="m-desc">' + (unlocked ? mode.desc : UI.modeLockHint(mode.id)) + '</span>' + badge;
      card.addEventListener('click', function () {
        MG.AudioFX.play('tap');
        if (!UI.modeUnlocked(mode.id)) {
          UI.toast(UI.modeLockHint(mode.id));
          return;
        }
        UI.selectedMode = mode.id;
        UI.renderHome();
      });
      grid.appendChild(card);
    });

    var tabs = $('difficulty-tabs');
    tabs.innerHTML = '';
    MG.DIFFICULTIES.forEach(function (diff, index) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'diff-tab' + (index === save.difficulty ? ' selected' : '');
      btn.innerHTML = diff.name + '<small>' + diff.short + ' · ' + diff.hp + '心</small>';
      btn.addEventListener('click', function () {
        MG.AudioFX.play('tap');
        save.difficulty = index;
        MG.Save.save();
        UI.renderHome();
      });
      tabs.appendChild(btn);
    });

    $('btn-start').textContent = UI.startLabel(UI.selectedMode);
  };

  UI.selectHero = function (delta) {
    var save = MG.Save.data;
    save.hero = (save.hero + delta + MG.HEROES.length) % MG.HEROES.length;
    MG.Save.save();
    MG.AudioFX.play('select');
    UI.renderHome();
  };

  UI.openStages = function () {
    UI.selectedMode = 'campaign';
    var save = MG.Save.data;
    var first = 0;
    for (var i = 0; i < 9; i++) {
      if (!save.cleared[i]) { first = i; break; }
      if (i === 8) first = 8;
    }
    UI.selectedStage = first;
    UI.showScreen('stages');
  };

  UI.renderStages = function () {
    var save = MG.Save.data;
    $('stages-coins').textContent = save.coins;
    $('stages-title').textContent = '闯关 · ' + MG.DIFFICULTIES[save.difficulty].name;
    $('stages-banner').innerHTML = '选择关卡出击。每关击败怪兽获得 <b>1~3 星</b>，' +
      '首次通关会发放金币。第 9 关是 <b>杰顿</b> 光线对拼。';

    var list = $('stage-list');
    list.innerHTML = '';
    MG.STAGES.forEach(function (stage, index) {
      var unlocked = UI.stageUnlocked(index);
      var stars = save.stars[index] || 0;
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'stage-row' + (index === UI.selectedStage ? ' selected' : '') + (unlocked ? '' : ' locked');
      row.innerHTML =
        '<span class="stage-thumb"><img src="' + MG.monsterSprite(index, 'idle') + '" alt=""></span>' +
        '<span class="stage-info"><b>' + (index + 1) + '. ' + stage.name +
        (stage.boss ? '<span class="stage-boss">BOSS</span>' : '') + '</b>' +
        '<span>' + stage.monsterName + ' · ' + stage.domain + '</span></span>' +
        '<span class="stage-stars">' + (unlocked ? ('★'.repeat(stars) + '☆'.repeat(3 - stars)) : '🔒') + '</span>';
      row.addEventListener('click', function () {
        MG.AudioFX.play('tap');
        if (!unlocked) {
          UI.toast('先通关上一关');
          return;
        }
        UI.selectedStage = index;
        UI.renderStages();
      });
      list.appendChild(row);
    });

    var start = $('stages-start');
    start.textContent = '第 ' + (UI.selectedStage + 1) + ' 关 · 出击';
    start.disabled = !UI.stageUnlocked(UI.selectedStage);
  };

  UI.renderGallery = function () {
    var save = MG.Save.data;
    var tabs = $('gallery-tabs');
    tabs.querySelectorAll('.tab').forEach(function (tab) {
      tab.classList.toggle('active', tab.dataset.tab === UI.galleryTab);
    });
    var grid = $('gallery-grid');
    grid.innerHTML = '';
    var detail = $('gallery-detail');

    if (UI.galleryTab === 'heroes') {
      var seenCount = 0;
      MG.HEROES.forEach(function (hero, index) {
        if (save.heroesSeen[index]) seenCount++;
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'gallery-cell' + (index === UI.galleryHero ? ' selected' : '');
        cell.innerHTML = '<img src="' + MG.heroSprite(index, 'idle') + '" alt="">' +
          '<span>' + hero.short + '</span>';
        cell.addEventListener('click', function () {
          UI.galleryHero = index;
          UI.renderGallery();
        });
        grid.appendChild(cell);
      });
      $('gallery-count').textContent = seenCount;
      var hero = MG.HEROES[UI.galleryHero];
      detail.innerHTML = '<img src="' + MG.heroSprite(UI.galleryHero, 'fight') + '" alt="">' +
        '<div class="gd-text"><b>' + hero.name + '</b>' +
        '<span>' + hero.perkText + (save.heroesSeen[UI.galleryHero] ? '' : ' · 尚未出战收录') + '</span></div>';
    } else {
      var mSeen = 0;
      MG.MONSTERS.forEach(function (monster, index) {
        if (save.monstersSeen[index]) mSeen++;
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'gallery-cell' + (index === UI.galleryMonster ? ' selected' : '');
        cell.innerHTML = '<img src="' + MG.monsterSprite(index, 'idle') + '" alt="">' +
          '<span>' + monster.name + '</span>';
        cell.addEventListener('click', function () {
          UI.galleryMonster = index;
          UI.renderGallery();
        });
        grid.appendChild(cell);
      });
      $('gallery-count').textContent = mSeen;
      var monster = MG.MONSTERS[UI.galleryMonster];
      detail.innerHTML = '<img src="' + MG.monsterSprite(UI.galleryMonster, 'roar') + '" alt="">' +
        '<div class="gd-text"><b>' + monster.name + '</b>' +
        '<span>' + monster.domain + (save.monstersSeen[UI.galleryMonster] ? '' : ' · 尚未遭遇') + '</span></div>';
    }
  };

  UI.renderSettings = function () {
    var save = MG.Save.data;
    var list = $('settings-list');
    list.innerHTML = '';

    function addRow(title, desc, control) {
      var row = document.createElement('div');
      row.className = 'setting-row';
      var info = document.createElement('div');
      info.innerHTML = '<div class="s-title">' + title + '</div><div class="s-desc">' + desc + '</div>';
      row.appendChild(info);
      row.appendChild(control);
      list.appendChild(row);
    }

    function makeSwitch(on, onChange) {
      var sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'switch' + (on ? ' on' : '');
      sw.addEventListener('click', function () {
        on = !on;
        sw.classList.toggle('on', on);
        MG.AudioFX.play('tap');
        onChange(on);
      });
      return sw;
    }

    addRow('音效', '答题、暴击、必杀与光线对拼的提示音',
      makeSwitch(!save.muted, function (on) {
        save.muted = !on;
        MG.AudioFX.setMuted(save.muted);
        MG.Save.save();
      }));

    addRow('低龄模式', '题目降一档、暴击区更宽、关闭格挡与限时干扰',
      makeSwitch(!!save.lowAge, function (on) {
        save.lowAge = on;
        MG.Save.save();
      }));

    var help = document.createElement('button');
    help.type = 'button';
    help.className = 'danger-btn';
    help.textContent = '查看操作';
    help.addEventListener('click', function () {
      MG.UI.overlay(
        '<div class="ov-tutorial"><div class="ov-kicker">HOW TO PLAY</div>' +
        '<div class="ov-title">操作说明</div>' +
        '<ul>' +
        '<li>点击答案直接作答，不需要先选再确认。</li>' +
        '<li>答对后进入暴击判定：看准金色区域点击「暴击」。</li>' +
        '<li>连续答对累积必杀槽，槽满后点击「必杀」释放节奏 QTE。</li>' +
        '<li>第 9 关 Boss 会进入五拍光线对拼，接住三拍即可获胜。</li>' +
        '<li>首页左右箭头切换英雄，难度影响时间、生命与怪兽血量。</li>' +
        '</ul>' +
        '<div class="ov-actions"><button class="primary-btn" data-ov="0">知道了</button></div></div>'
      );
      MG.UI.bindOverlayActions([{ onClick: function () { MG.UI.hideOverlay(); } }]);
    });
    addRow('操作说明', '触屏作答、暴击、必杀与光线对拼', help);

    var reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'danger-btn';
    reset.textContent = '清除进度';
    reset.addEventListener('click', function () {
      MG.UI.overlay(
        '<div class="ov-kicker">RESET</div><div class="ov-title red">清除本地进度？</div>' +
        '<div class="ov-sub">星级、金币、图鉴与最佳成绩都会清空。设备上的固件存档不受影响。</div>' +
        '<div class="ov-actions"><button class="primary-btn" data-ov="0">确认清除</button>' +
        '<button class="ghost-btn" data-ov="1">取消</button></div>'
      );
      MG.UI.bindOverlayActions([
        {
          onClick: function () {
            var fresh = MG.Save.reset();
            UI.selectedMode = 'campaign';
            UI.selectedStage = 0;
            MG.AudioFX.setMuted(fresh.muted);
            UI.hideOverlay();
            UI.renderSettings();
            UI.toast('已清除本地进度');
          },
        },
        { onClick: function () { MG.UI.hideOverlay(); } },
      ]);
    });
    addRow('清除进度', '只清除浏览器本地存档', reset);
  };

  UI.preloadHero = function (index) {
    var early = ['idle', 'fight', 'victory'];
    early.forEach(function (pose) {
      var img = new Image();
      img.src = MG.heroSprite(index, pose);
    });
    setTimeout(function () {
      MG.HERO_POSES.forEach(function (pose) {
        if (early.indexOf(pose) !== -1) return;
        var img = new Image();
        img.src = MG.heroSprite(index, pose);
      });
    }, 2000);
  };

  UI.preloadMonster = function (index) {
    var early = ['idle', 'attack', 'hurt'];
    early.forEach(function (pose) {
      var img = new Image();
      img.src = MG.monsterSprite(index, pose);
    });
    setTimeout(function () {
      MG.MONSTER_POSES.forEach(function (pose) {
        if (early.indexOf(pose) !== -1) return;
        var img = new Image();
        img.src = MG.monsterSprite(index, pose);
      });
    }, 2000);
  };

  UI.init = function () {
    var save = MG.Save.data;
    MG.AudioFX.setMuted(!!save.muted);

    $('hero-prev').addEventListener('click', function () { UI.selectHero(-1); });
    $('hero-next').addEventListener('click', function () { UI.selectHero(1); });

    $('btn-start').addEventListener('click', function () {
      MG.AudioFX.play('tap');
      if (!UI.modeUnlocked(UI.selectedMode)) {
        UI.toast(UI.modeLockHint(UI.selectedMode));
        return;
      }
      if (UI.selectedMode === 'campaign') {
        UI.openStages();
      } else {
        UI.startSession(UI.selectedMode, 0);
      }
    });

    $('stages-back').addEventListener('click', function () { UI.showScreen('home'); });
    $('stages-start').addEventListener('click', function () {
      MG.AudioFX.play('tap');
      UI.startSession('campaign', UI.selectedStage);
    });

    $('btn-gallery').addEventListener('click', function () {
      MG.AudioFX.play('tap');
      UI.showScreen('gallery');
    });
    $('gallery-back').addEventListener('click', function () { UI.showScreen('home'); });

    $('gallery-tabs').addEventListener('click', function (event) {
      var tab = event.target.closest('.tab');
      if (!tab) return;
      UI.galleryTab = tab.dataset.tab;
      MG.AudioFX.play('tap');
      UI.renderGallery();
    });

    $('btn-settings').addEventListener('click', function () {
      MG.AudioFX.play('tap');
      UI.showScreen('settings');
    });
    $('settings-back').addEventListener('click', function () { UI.showScreen('home'); });

    $('battle-pause').addEventListener('click', function () {
      if (UI.active) UI.openPause();
    });

    $('btn-hint').addEventListener('click', function () {
      if (UI.active && UI.active.useHint) UI.active.useHint();
    });

    $('btn-ultimate').addEventListener('click', function () {
      if (UI.active && UI.active.useUltimate) UI.active.useUltimate();
    });

    document.addEventListener('pointerdown', function () { MG.AudioFX.unlock(); }, { once: true });

    // iOS double-tap zoom guard.
    document.addEventListener('dblclick', function (event) { event.preventDefault(); }, { passive: false });

    UI.renderHome();
    UI.showScreen('home');
  };

  return UI;
})();
