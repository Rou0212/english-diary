(() => {
  'use strict';
  const endpoint = 'https://english-diary.onrender.com/api/check-grammar';

  // Keep each slice verbatim. The reader and the grammar panel share these boundaries.
  function sentences(content) {
    const parts = [];
    for (const line of String(content || '').split(/\r\n?|\n/)) {
      let start = 0;
      const boundary = /(?:[.!?]+["”’')\]]*(?=\s|$)|[。！？]+[」』”’]*)/g;
      let hit;
      while ((hit = boundary.exec(line))) {
        const part = line.slice(start, boundary.lastIndex).trim();
        if (hit[0] === '.' && /\b(?:Mr|Mrs|Ms|Dr|Prof|e\.g|i\.e)\.$/i.test(part)) continue;
        if (part) parts.push(part);
        start = boundary.lastIndex;
      }
      const tail = line.slice(start).trim();
      if (tail) parts.push(tail);
    }
    return parts;
  }

  const past = {
    go: 'went', eat: 'ate', see: 'saw', do: 'did', have: 'had', make: 'made',
    get: 'got', buy: 'bought', take: 'took', meet: 'met', feel: 'felt', visit: 'visited',
    watch: 'watched', play: 'played', work: 'worked', walk: 'walked', study: 'studied'
  };
  const base = Object.fromEntries(Object.entries(past).map(([verb, form]) => [form, verb]));
  const toPast = (whole, prefix, word) => Object.hasOwn(past, word) ? prefix + past[word] : whole;
  function simplePast(whole, prefix, verb, rest) {
    // Avoid time comparisons and subordinate clauses like “I feel better than yesterday.”
    if (/\b(and|but|or|because|when|that|which|who|since|before|after|if|every|as|until|from|of|than|like|about)\b/i.test(rest)) return whole;
    return toPast(prefix + verb, prefix, verb) + rest;
  }
  const rules = [
    ['主詞與動詞一致', /^I\s+(?:are|is)\b/i, 'I am', '主詞是 I 時，現在式的 be 動詞用 am。'],
    ['主詞與動詞一致', /^(We|They|You)\s+is\b/i, '$1 are', 'we、they 和 you 搭配 are。'],
    ['主詞與動詞一致', /^(He|She|It)\s+are\b/i, '$1 is', '主詞是 he、she 或 it 時，用 is。'],
    ['主詞與動詞一致', /^(He|She|It)\s+have\b/i, '$1 has', '現在簡單式裡，第三人稱單數要用 has。'],
    ['主詞與動詞一致', /^(He|She|It)\s+don['’]t\b/i, "$1 doesn't", '第三人稱單數的現在式否定用 doesn’t 加原形動詞。'],
    ['過去式動詞', /^(Yesterday,?\s+(?:I|we|they|you|he|she|it)\s+)([a-z]+)\b/i,
      toPast,
      'Yesterday 表示昨天，敘述當時做了什麼要用過去式。'],
    ['過去式動詞', /^((?:I|We|They|You|He|She|It)\s+)([a-z]+)((?:\s+[a-z'’]+){0,8}\s+(?:yesterday|last (?:night|week|month|year))[.!]?)$/i,
      simplePast, '句尾的時間指向過去，描述當時的動作要用過去式。'],
    ['助動詞', /\b(did(?:n['’]t| not)?)\s+([a-z]+)\b/gi,
      (whole, prefix, word) => Object.hasOwn(base, word) ? prefix + ' ' + base[word] : whole,
      'did 已經表示過去，後面的動詞用原形。'],
    ['冠詞 a/an', /\b(a)(?=\s+(?:apple|egg|orange|elephant|umbrella|hour|idea|interesting|amazing|old|English)\b)/gi,
      article => article + 'n', '後面的字以母音開頭，冠詞用 an。'],
    ['冠詞 a/an', /\b(an)(?=\s+(?:university|user|useful|European|one-way|book|car|friend|dog|cat)\b)/gi,
      article => article[0], '冠詞要看發音。後面的字以子音開頭，用 a。'],
    ['副詞用法', /\b(very) much (?=(?:happy|tired|busy|sad)\b)/gi, '$1 ',
      '形容開心、疲累等狀態時，在形容詞前加 very 就可以了。'],
    ['比較級', /\bmore (better|worse|busier|easier|happier|faster|bigger|smaller)\b/gi, '$1',
      '這個字已經是比較級了，可以省略前面的 more。']
  ];

  function local(content, reason = '') {
    const corrections = [];
    for (const original of sentences(content)) {
      let corrected = original;
      const categories = new Set();
      const notes = [];
      for (const [category, pattern, replacement, note] of rules) {
        const next = corrected.replace(pattern, replacement);
        if (next === corrected) continue;
        categories.add(category);
        notes.push(note);
        corrected = next;
      }
      if (notes.length) corrections.push({
        original, corrected, explanation: notes.join(' '), natural: '',
        grammarType: [...categories].join('、')
      });
    }
    return {
      source: 'local', corrections, encouragement: '',
      notice: reason + '本機只檢查部分常見句型，仍可能漏掉文法或語意問題。'
    };
  }

  function plain(value, limit, optional = false) {
    if (typeof value !== 'string' || value.length > limit || (!optional && !value.trim()) ||
        /[<>\x00-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]|(?:https?:\/\/|javascript:)/i.test(value)) {
      throw new Error('Invalid response field');
    }
    return value.trim();
  }

  function validate(data, content) {
    const remaining = sentences(content);
    if (!Array.isArray(data?.corrections) || data.corrections.length > remaining.length) {
      throw new Error('Invalid correction list');
    }
    const encouragement = plain(data.encouragement, 1000, true);
    const corrections = data.corrections.map(item => {
      const original = plain(item.original, 4000);
      const index = remaining.indexOf(original);
      if (index < 0) throw new Error('Unmatched sentence');
      remaining.splice(index, 1);
      const grammarType = plain(item.grammarType, 80);
      if (grammarType in Object.prototype) throw new Error('Invalid grammar type');
      return {
        original, grammarType,
        corrected: plain(item.corrected, 4000),
        explanation: plain(item.explanation, 2000),
        natural: plain(item.natural, 4000, true)
      };
    });
    return { source: 'ai', corrections, encouragement, notice: '' };
  }

  async function check({ title = '', mood = '', content }, { online = true } = {}) {
    if (!online || !content?.trim()) return local(content);
    if (content.length > 4000) return local(content, '超過 4,000 字，這次未送出日記。');
    let timer;
    try {
      const controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: controller.signal, credentials: 'omit', redirect: 'error',
        body: JSON.stringify({ title, mood, content })
      });
      if (!response.ok || Number(response.headers?.get('content-length')) > 131072) {
        throw new Error('Invalid grammar response');
      }
      return validate(await response.json(), content);
    } catch {
      return local(content, '這次未取得有效的 AI 回覆，已改用本機檢查。');
    } finally {
      clearTimeout(timer);
    }
  }

  window.DiaryGrammar = { sentences, local, check };
})();
