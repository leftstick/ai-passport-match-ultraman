/* Question generation ported from main/core/math_question.c. */
window.MG = window.MG || {};

MG.Questions = (function () {
  var CN_DIGIT = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  function makeRng(seed) {
    var state = (seed >>> 0) || 0x9e3779b9;
    return {
      next: function () {
        var x = state;
        x ^= x << 13; x >>>= 0;
        x ^= x >>> 17; x >>>= 0;
        x ^= x << 5; x >>>= 0;
        if (x === 0) x = 0x9e3779b9;
        state = x;
        return x >>> 0;
      },
      below: function (bound) {
        if (!bound) return 0;
        return this.next() % bound;
      },
    };
  }

  function rngRange(rng, low, high) {
    if (high <= low) return low;
    return low + rngBelow(rng, high - low + 1);
  }

  function rngBelow(rng, bound) {
    return rng.below(bound >>> 0);
  }

  function addCandidate(list, value, answer) {
    if (value < 0 || value > 200 || value === answer) return;
    if (list.indexOf(value) !== -1) return;
    if (list.length < 16) list.push(value);
  }

  function shuffleInts(values, rng) {
    for (var i = values.length - 1; i > 0; i--) {
      var j = rngBelow(rng, i + 1);
      var tmp = values[i];
      values[i] = values[j];
      values[j] = tmp;
    }
  }

  function finishQuestion(q, answer, baseKind, a, b, c, rng) {
    q.answer = answer;
    q.kind = baseKind;
    var candidates = [];
    addCandidate(candidates, answer - 1, answer);
    addCandidate(candidates, answer + 1, answer);
    addCandidate(candidates, answer - 10, answer);
    addCandidate(candidates, answer + 10, answer);

    if (baseKind === 'add') {
      var noCarry = ((a % 10 + b % 10) % 10) + (Math.floor(a / 10) + Math.floor(b / 10)) * 10;
      addCandidate(candidates, noCarry, answer);
      addCandidate(candidates, noCarry + 10, answer);
    } else if (baseKind === 'sub') {
      var forgotBorrow = (Math.floor(a / 10) - Math.floor(b / 10)) * 10 +
        ((((a % 10) - (b % 10)) + 10) % 10);
      addCandidate(candidates, forgotBorrow, answer);
      addCandidate(candidates, b - a, answer);
    } else if (baseKind === 'mul') {
      addCandidate(candidates, a * (b - 1), answer);
      addCandidate(candidates, a * (b + 1), answer);
      addCandidate(candidates, (a - 1) * b, answer);
      addCandidate(candidates, (a + 1) * b, answer);
    } else if (baseKind === 'div') {
      addCandidate(candidates, answer - 2, answer);
      addCandidate(candidates, answer + 2, answer);
    } else if (baseKind === 'mix') {
      var product = a * b;
      addCandidate(candidates, product, answer);
      addCandidate(candidates, answer + Math.abs(c), answer);
      addCandidate(candidates, answer - Math.abs(c), answer);
    }

    for (var step = 2; candidates.length < 6; step++) {
      addCandidate(candidates, answer + step, answer);
      addCandidate(candidates, answer - step, answer);
    }

    shuffleInts(candidates, rng);
    var options = [answer, candidates[0], candidates[1]];
    shuffleInts(options, rng);
    q.options = options;
    for (var i = 0; i < options.length; i++) {
      if (options[i] === answer) q.correctIndex = i;
    }
  }

  function cnNumber(value) {
    if (value < 0) value = 0;
    if (value < 10) return CN_DIGIT[value];
    if (value < 20) return value === 10 ? '十' : '十' + CN_DIGIT[value % 10];
    var tens = Math.floor(value / 10);
    var ones = value % 10;
    return ones === 0 ? CN_DIGIT[tens] + '十' : CN_DIGIT[tens] + '十' + CN_DIGIT[ones];
  }

  function mulPhrase(a, b) {
    if (a < 1 || a > 9 || b < 1 || b > 9) return '乘法口诀';
    var low = Math.min(a, b);
    var high = Math.max(a, b);
    var product = low * high;
    if (product < 10) return CN_DIGIT[low] + CN_DIGIT[high] + '得' + cnNumber(product);
    return CN_DIGIT[low] + CN_DIGIT[high] + cnNumber(product);
  }

  function hintFor(q, baseKind, a, b) {
    if (baseKind === 'add') {
      q.hint = (a % 10 + b % 10) >= 10 ? '个位相加满十，要进位' : '先算个位，再算十位';
    } else if (baseKind === 'sub') {
      q.hint = (a % 10) < (b % 10) ? '个位不够减，向十位借一' : '先算个位，再算十位';
    } else if (baseKind === 'mul') {
      q.hint = '口诀：' + mulPhrase(a, b);
    } else if (baseKind === 'div') {
      q.hint = '想：' + mulPhrase(b, a / b);
    } else if (baseKind === 'mix') {
      q.hint = '先算乘法，再算加减';
    } else {
      q.hint = '用逆运算想一想';
    }
  }

  function blank() {
    return { text: '', hint: '', options: [0, 0, 0], answer: 0, correctIndex: 0, kind: '', mathStage: 1 };
  }

  function makeAdd(q, stage, rng) {
    var a = 0, b = 0, attempt;
    if (stage <= 1) {
      for (attempt = 0; attempt < 32; attempt++) {
        a = rngRange(rng, 1, 10);
        b = rngRange(rng, 1, 10);
        if (a + b <= 20 && (attempt > 8 || (a % 10 + b % 10) >= 10)) break;
      }
    } else {
      for (attempt = 0; attempt < 48; attempt++) {
        a = rngRange(rng, 10, 89);
        b = rngRange(rng, 10, 100 - a);
        if (a + b <= 100 && (attempt > 8 || (a % 10 + b % 10) >= 10)) break;
      }
    }
    q.text = a + ' + ' + b + ' = ?';
    finishQuestion(q, a + b, 'add', a, b, 0, rng);
    hintFor(q, 'add', a, b);
  }

  function makeSub(q, stage, rng) {
    var a = 0, b = 0, attempt;
    if (stage <= 1) {
      for (attempt = 0; attempt < 32; attempt++) {
        a = rngRange(rng, 2, 20);
        b = rngRange(rng, 1, a - 1);
        if (attempt > 8 || (a > 10 && (a % 10) < (b % 10))) break;
      }
    } else {
      for (attempt = 0; attempt < 48; attempt++) {
        a = rngRange(rng, 21, 99);
        b = rngRange(rng, 10, a - 1);
        if (attempt > 8 || (a % 10) < (b % 10)) break;
      }
    }
    q.text = a + ' - ' + b + ' = ?';
    finishQuestion(q, a - b, 'sub', a, b, 0, rng);
    hintFor(q, 'sub', a, b);
  }

  function makeMul(q, stage, rng) {
    var a, b;
    if (stage <= 1) {
      a = rngRange(rng, 2, 5);
      b = rngRange(rng, 1, 9);
    } else if (stage === 2) {
      a = rngRange(rng, 6, 9);
      b = rngRange(rng, 1, 9);
    } else {
      a = rngRange(rng, 2, 9);
      b = rngRange(rng, 2, 9);
    }
    q.text = a + ' × ' + b + ' = ?';
    finishQuestion(q, a * b, 'mul', a, b, 0, rng);
    hintFor(q, 'mul', a, b);
  }

  function makeDiv(q, rng) {
    var divisor = rngRange(rng, 2, 9);
    var quotient = rngRange(rng, 2, 9);
    var dividend = divisor * quotient;
    q.text = dividend + ' ÷ ' + divisor + ' = ?';
    finishQuestion(q, quotient, 'div', dividend, divisor, 0, rng);
    hintFor(q, 'div', dividend, divisor);
  }

  function makeFill(q, rng) {
    var family = rngRange(rng, 0, 3);
    if (family === 0) {
      var a = rngRange(rng, 1, 80);
      var b = rngRange(rng, 1, 100 - a);
      var sum = a + b;
      if (rngBelow(rng, 2) === 0) {
        q.text = '? + ' + b + ' = ' + sum;
        finishQuestion(q, a, 'fill', a, b, 0, rng);
      } else {
        q.text = a + ' + ? = ' + sum;
        finishQuestion(q, b, 'fill', a, b, 0, rng);
      }
      q.hint = '用减法想一想';
    } else if (family === 1) {
      var a2 = rngRange(rng, 21, 99);
      var b2 = rngRange(rng, 1, a2 - 1);
      var diff = a2 - b2;
      if (rngBelow(rng, 2) === 0) {
        q.text = '? - ' + b2 + ' = ' + diff;
        finishQuestion(q, a2, 'fill', a2, b2, 0, rng);
      } else {
        q.text = a2 + ' - ? = ' + diff;
        finishQuestion(q, b2, 'fill', a2, b2, 0, rng);
      }
      q.hint = '用加法想一想';
    } else if (family === 2) {
      var a3 = rngRange(rng, 2, 9);
      var b3 = rngRange(rng, 1, 9);
      var product = a3 * b3;
      if (rngBelow(rng, 2) === 0) {
        q.text = '? × ' + b3 + ' = ' + product;
        finishQuestion(q, a3, 'fill', a3, b3, 0, rng);
      } else {
        q.text = a3 + ' × ? = ' + product;
        finishQuestion(q, b3, 'fill', a3, b3, 0, rng);
      }
      q.hint = '口诀：' + mulPhrase(a3, b3);
    } else {
      var divisor = rngRange(rng, 2, 9);
      var quotient = rngRange(rng, 2, 9);
      var dividend = divisor * quotient;
      if (rngBelow(rng, 2) === 0) {
        q.text = '? ÷ ' + divisor + ' = ' + quotient;
        finishQuestion(q, dividend, 'fill', dividend, divisor, 0, rng);
      } else {
        q.text = dividend + ' ÷ ? = ' + quotient;
        finishQuestion(q, divisor, 'fill', dividend, divisor, 0, rng);
      }
      q.hint = '用乘法口诀想一想';
    }
  }

  function makeMix(q, rng) {
    var a = rngRange(rng, 2, 9);
    var b = rngRange(rng, 2, 9);
    var plus = rngBelow(rng, 2) === 0;
    var product = a * b;
    if (plus) {
      var c = rngRange(rng, 1, 100 - product);
      q.text = a + ' × ' + b + ' + ' + c + ' = ?';
      finishQuestion(q, product + c, 'mix', a, b, c, rng);
    } else {
      if (product <= 1) {
        makeMix(q, rng);
        return;
      }
      var c2 = rngRange(rng, 1, product - 1);
      q.text = a + ' × ' + b + ' - ' + c2 + ' = ?';
      finishQuestion(q, product - c2, 'mix', a, b, -c2, rng);
    }
    q.hint = '先算乘法，再算加减';
  }

  function pickKind(stage, rng) {
    var roll = rngBelow(rng, 100);
    if (stage <= 1) {
      if (roll < 45) return 'add';
      if (roll < 75) return 'sub';
      return 'mul';
    }
    if (stage === 2) {
      if (roll < 35) return 'add';
      if (roll < 65) return 'sub';
      return 'mul';
    }
    if (stage === 3) {
      if (roll < 25) return 'add';
      if (roll < 50) return 'sub';
      if (roll < 70) return 'mul';
      if (roll < 85) return 'div';
      return 'fill';
    }
    if (roll < 20) return 'add';
    if (roll < 40) return 'sub';
    if (roll < 55) return 'div';
    if (roll < 75) return 'fill';
    return 'mix';
  }

  function generateOnce(q, stage, rng) {
    var kind = pickKind(stage, rng);
    if (kind === 'add') makeAdd(q, stage, rng);
    else if (kind === 'sub') makeSub(q, stage, rng);
    else if (kind === 'mul') makeMul(q, stage, rng);
    else if (kind === 'div') makeDiv(q, rng);
    else if (kind === 'fill') makeFill(q, rng);
    else makeMix(q, rng);
    q.mathStage = stage;
  }

  function seenBefore(history, text) {
    if (!history) return false;
    for (var i = 0; i < history.length; i++) {
      if (history[i].text === text) return true;
    }
    return false;
  }

  function generate(stage, assist, rng, history) {
    var effective = stage;
    if (effective < 1) effective = 1;
    if (effective > 4) effective = 4;
    if (assist && effective > 1) effective--;
    var q = blank();
    for (var attempt = 0; attempt < 24; attempt++) {
      generateOnce(q, effective, rng);
      if (!history || !history.length || !seenBefore(history, q.text)) return q;
    }
    return q;
  }

  function hundred(rng) {
    var minus = 1 + rngBelow(rng, 99);
    var typeB = rngBelow(rng, 2) === 1;
    var q = blank();
    var answer = 100 - minus;
    if (typeB) {
      q.text = '100 - ? = ' + minus;
      q.hint = '想：100 - 结果 = 减数';
    } else {
      q.text = '100 - ' + minus + ' = ?';
      q.hint = minus % 10 !== 0 ? '个位不够减，从100借一' : '先算十位，再算个位';
    }
    finishQuestion(q, answer, 'sub', 100, minus, 0, rng);
    q.kind = typeB ? 'hundredB' : 'hundredA';
    q.mathStage = 4;
    return q;
  }

  function campaignTier(stage, difficulty) {
    var tier = MG.STAGES[stage].mathStage + MG.DIFFICULTIES[difficulty].mathDelta;
    if (tier < 1) tier = 1;
    if (tier > 4) tier = 4;
    return tier;
  }

  return {
    makeRng: makeRng,
    generate: generate,
    hundred: hundred,
    campaignTier: campaignTier,
    cnNumber: cnNumber,
    mulPhrase: mulPhrase,
  };
})();
