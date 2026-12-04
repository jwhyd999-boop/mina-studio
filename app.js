/* Mina Studio — prompt to image (free, no key) / prompt to short video (fal API key) */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  var K_FAL = 'ms.falKey';
  var K_POLL = 'ms.pollKey';
  var K_HIST = 'ms.history';

  var store = {
    get: function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  var RATIOS = {
    '1:1': { w: 1024, h: 1024, video: '1:1' },
    '3:4': { w: 768, h: 1024, video: '9:16' },
    '16:9': { w: 1280, h: 720, video: '16:9' }
  };

  var VIDEO_MODELS = {
    'fal-ai/wan/v2.2-a14b/text-to-video': { label: 'Wan 2.2', ratio: true },
    'fal-ai/kling-video/v2.5-turbo/pro/text-to-video': { label: 'Kling 2.5 Turbo', ratio: true, duration: '5' },
    'fal-ai/ltx-video': { label: 'LTX Video', ratio: false }
  };

  var IDEAS = [
    'صورة سينمائية لشارع مصري قديم وقت المغرب، إضاءة دافئة، تفاصيل عالية',
    'بوستر رياضي بستايل نيون، ألوان بنفسجي وأزرق، خلفية داكنة',
    'لوجو بسيط لمشروع قهوة، خطوط نظيفة، لون واحد',
    'صورة احترافية لجهاز موبايل على خلفية متدرجة، إضاءة استوديو',
    'مشهد فيديو: موجات بحر بتتحرك ببطء وقت الغروب، كاميرا سينمائية'
  ];

  var state = { mode: 'image', busy: false, ratio: '1:1', objUrl: '', lastPrompt: '' };

  var el = {
    segmented: $('#segmented'), tabs: $$('.segmented button'),
    prompt: $('#prompt'), count: $('#count'), ideas: $('#ideas'),
    ratios: $('#ratios'), videoOpts: $('#videoOpts'), videoModel: $('#videoModel'),
    go: $('#go'), goLabel: $('#goLabel'), goSpinner: $('#goSpinner'), status: $('#status'),
    result: $('#result'), frame: $('#frame'), outImg: $('#outImg'), outVideo: $('#outVideo'),
    skeleton: $('#skeleton'), actions: $('#actions'), download: $('#downloadBtn'),
    again: $('#againBtn'), open: $('#openBtn'), meta: $('#meta'), empty: $('#empty'),
    historyWrap: $('#historyWrap'), history: $('#history'), clearHistory: $('#clearHistory'),
    sheet: $('#sheet'), closeSheet: $('#closeSheet'), openSettings: $('#openSettings'),
    falKey: $('#falKey'), pollKey: $('#pollKey'), keyState: $('#keyState'),
    saveKeys: $('#saveKeys'), clearKeys: $('#clearKeys'), toast: $('#toast')
  };

  /* ---------- small ui helpers ---------- */

  var toastTimer;
  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.hidden = false;
    requestAnimationFrame(function () { el.toast.classList.add('show'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('show');
      setTimeout(function () { el.toast.hidden = true; }, 240);
    }, 2600);
  }

  function setStatus(text) {
    if (!el.status) return;
    if (!text) { el.status.hidden = true; el.status.textContent = ''; return; }
    el.status.hidden = false;
    el.status.textContent = text;
  }

  function setBusy(busy) {
    state.busy = busy;
    if (el.go) el.go.disabled = busy;
    if (el.goSpinner) el.goSpinner.hidden = !busy;
    if (el.goLabel) el.goLabel.textContent = busy
      ? (state.mode === 'video' ? 'بيتولد الفيديو…' : 'بيتولد…')
      : (state.mode === 'video' ? 'ولّد الفيديو' : 'ولّد الصورة');
  }

  function showSkeleton(on) {
    if (el.skeleton) el.skeleton.hidden = !on;
    if (el.frame) el.frame.hidden = !on;
    if (el.result && on) el.result.hidden = false;
    if (el.empty) el.empty.hidden = true;
  }

  function stamp() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  function showError(err) {
    var msg = (err && err.message) ? err.message : 'حصلت مشكلة. جرب تاني.';
    setStatus('');
    toast(msg);
    if (el.empty) el.empty.hidden = false;
    if (el.frame) el.frame.hidden = true;
    if (el.skeleton) el.skeleton.hidden = true;
    if (el.result && !el.outImg.src && !el.outVideo.src) el.result.hidden = true;
  }

  /* ---------- mode ---------- */

  function setMode(mode) {
    state.mode = mode;
    var idx = mode === 'video' ? 1 : 0;
    if (el.segmented) el.segmented.setAttribute('data-index', String(idx));
    el.tabs.forEach(function (t) {
      t.setAttribute('aria-selected', t.getAttribute('data-mode') === mode ? 'true' : 'false');
    });
    if (el.videoOpts) el.videoOpts.hidden = mode !== 'video';
    if (el.prompt) el.prompt.placeholder = mode === 'video'
      ? 'اكتب مشهد الفيديو… مثال: موجات بحر بتتحرك ببطء وقت الغروب، كاميرا سينمائية'
      : 'اكتب اللي في دماغك… مثال: صورة سينمائية لشارع مصري قديم وقت المغرب، إضاءة دافئة، تفاصيل عالية';
    if (el.goLabel && !state.busy) el.goLabel.textContent = mode === 'video' ? 'ولّد الفيديو' : 'ولّد الصورة';
    updateNotice();
  }

  var noticeEl = null;
  function updateNotice() {
    if (!noticeEl) return;
    var need = state.mode === 'video' && !store.get(K_FAL);
    noticeEl.hidden = !need;
  }

  /* ---------- image ---------- */

  function imageUrl(prompt, seed) {
    var r = RATIOS[state.ratio] || RATIOS['1:1'];
    var q = new URLSearchParams({
      width: String(r.w), height: String(r.h), seed: String(seed),
      model: 'flux', nologo: 'true'
    });
    return 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) + '?' + q.toString();
  }

  function pollHeaders() {
    var key = store.get(K_POLL).trim();
    return key ? { Authorization: 'Bearer ' + key } : {};
  }

  async function fetchImage(url, onRateLimit) {
    var res = await fetch(url, { headers: pollHeaders(), cache: 'no-store' });
    if (res.ok) {
      var blob = await res.blob();
      if (!blob.type || blob.type.indexOf('image') !== 0) throw new Error('الخدمة رجعت رد مش صورة. جرب تاني.');
      return blob;
    }
    var info = null;
    try { info = await res.clone().json(); } catch (e) {}
    var code = info && info.error && info.error.code;
    if (res.status === 402 || res.status === 429 || code === 'FREE_LIMIT' || code === 'RATE_LIMIT') {
      var retry = parseInt(res.headers.get('Retry-After') || '0', 10);
      if (!retry || isNaN(retry)) retry = 45;
      await onRateLimit(Math.min(retry, 60));
      var res2 = await fetch(url, { headers: pollHeaders(), cache: 'no-store' });
      if (res2.ok) return await res2.blob();
      throw new Error('الحد المجاني لسه شغال. استنى شوية وجرب تاني، أو ضيف مفتاح Pollinations من الإعدادات.');
    }
    if (res.status === 400) throw new Error('الوصف مش مقبول من الخدمة. جرب صياغة تانية.');
    throw new Error('مشكلة في توليد الصورة (' + res.status + '). جرب تاني.');
  }

  async function generateImage() {
    var prompt = el.prompt.value.trim();
    if (!prompt) { toast('اكتب وصف الأول ✍️'); el.prompt.focus(); return; }

    setBusy(true);
    showSkeleton(true);
    if (el.outImg) el.outImg.hidden = true;
    if (el.outVideo) { el.outVideo.pause(); el.outVideo.hidden = true; el.outVideo.removeAttribute('src'); }
    setStatus('بنجهز الصورة…');

    var seed = Math.floor(Math.random() * 1e9);
    var url = imageUrl(prompt, seed);

    try {
      var blob = await fetchImage(url, async function (secs) {
        setStatus('الحد المجاني: صورة كل ٤٥ ثانية. هنعيد المحاولة بعد ' + secs + ' ثانية…');
        await sleep((secs + 1) * 1000);
        setStatus('بنجهز الصورة…');
      });

      if (state.objUrl) { URL.revokeObjectURL(state.objUrl); state.objUrl = ''; }
      state.objUrl = URL.createObjectURL(blob);

      if (el.outImg) { el.outImg.src = state.objUrl; el.outImg.hidden = false; }
      if (el.frame) el.frame.hidden = false;
      if (el.skeleton) el.skeleton.hidden = true;
      if (el.result) el.result.hidden = false;
      if (el.actions) el.actions.hidden = false;

      var ext = (blob.type.indexOf('png') > -1) ? 'png' : 'jpg';
      if (el.download) {
        el.download.href = state.objUrl;
        el.download.setAttribute('download', 'mina-studio-' + stamp() + '.' + ext);
        el.download.removeAttribute('target');
        el.download.textContent = 'تحميل';
      }
      if (el.open) { el.open.href = url; el.open.hidden = false; }
      if (el.meta) el.meta.textContent = prompt;
      state.lastPrompt = prompt;

      saveHistory({ prompt: prompt, url: url, ratio: state.ratio, ts: Date.now() });
      setStatus('');
      el.result.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  /* ---------- video (fal) ---------- */

  function falError(status, data) {
    var detail = (data && (data.detail || data.message)) || '';
    if (typeof detail !== 'string') detail = '';
    detail = detail.slice(0, 140);
    if (status === 401 || status === 403) return 'مفتاح fal مش مقبول. راجع المفتاح من الإعدادات.';
    if (status === 402) return 'الرصيد في fal مش كفاية. اشحن من fal.ai/dashboard/billing.';
    if (status === 429) return 'الخدمة مزحومة. جرب بعد دقيقة.';
    return 'مشكلة في fal (' + status + ')' + (detail ? ': ' + detail : '');
  }

  async function falJson(res) {
    try { return await res.clone().json(); } catch (e) { return null; }
  }

  function firstVideoUrl(obj) {
    var seen = 0;
    function walk(v) {
      if (!v || seen > 60) return null;
      seen++;
      if (typeof v === 'string') return /\.(mp4|webm|mov)(\?|$)/i.test(v) ? v : null;
      if (typeof v !== 'object') return null;
      var keys = Object.keys(v);
      for (var i = 0; i < keys.length; i++) {
        var got = walk(v[keys[i]]);
        if (got) return got;
      }
      return null;
    }
    return walk(obj);
  }

  async function pollFal(job, key, startedAt) {
    var statusUrl = job.status_url;
    var responseUrl = job.response_url;
    if (!statusUrl || !responseUrl) throw new Error('رد غير متوقع من fal. جرب تاني.');
    var headers = { Authorization: 'Key ' + key };

    while (Date.now() - startedAt < 9 * 60 * 1000) {
      await sleep(2600);
      var res;
      try {
        res = await fetch(statusUrl, { headers: headers, cache: 'no-store' });
      } catch (e) { continue; }
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) throw new Error('مفتاح fal اترفض أثناء التنفيذ.');
        continue;
      }
      var s = await falJson(res);
      if (!s) continue;
      var elapsed = Math.round((Date.now() - startedAt) / 1000);
      if (s.status === 'IN_QUEUE') {
        setStatus(s.queue_position != null
          ? 'في انتظار الدور… ترتيبك ' + s.queue_position + ' (' + elapsed + ' ث)'
          : 'في انتظار الدور… (' + elapsed + ' ث)');
      } else if (s.status === 'IN_PROGRESS') {
        setStatus('بيتولد الفيديو… (' + elapsed + ' ث)');
      } else if (s.status === 'COMPLETED') {
        var outRes = await fetch(responseUrl, { headers: headers, cache: 'no-store' });
        if (!outRes.ok) throw new Error('مشكلة في استلام الفيديو (' + outRes.status + ').');
        return await outRes.json();
      } else if (s.status) {
        setStatus('الحالة: ' + s.status + ' (' + elapsed + ' ث)');
      }
    }
    throw new Error('الفيديو خد وقت أطول من المتوقع. جرب موديل أسرع (LTX).');
  }

  async function generateVideo() {
    var prompt = el.prompt.value.trim();
    if (!prompt) { toast('اكتب وصف الأول ✍️'); el.prompt.focus(); return; }
    var key = store.get(K_FAL).trim();
    if (!key) { openSheet(); toast('ضيف مفتاح fal من الإعدادات الأول 🎬'); return; }

    var model = el.videoModel ? el.videoModel.value : 'fal-ai/wan/v2.2-a14b/text-to-video';
    var cfg = VIDEO_MODELS[model] || {};
    var body = { prompt: prompt };
    if (cfg.ratio) body.aspect_ratio = (RATIOS[state.ratio] || RATIOS['1:1']).video;
    if (cfg.duration) body.duration = cfg.duration;

    setBusy(true);
    showSkeleton(true);
    if (el.outImg) el.outImg.hidden = true;
    if (el.outVideo) { el.outVideo.pause(); el.outVideo.hidden = true; el.outVideo.removeAttribute('src'); }
    setStatus('بنبعت الطلب لـ fal…');

    var startedAt = Date.now();
    try {
      var res = await fetch('https://queue.fal.run/' + model, {
        method: 'POST',
        headers: { Authorization: 'Key ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error(falError(res.status, await falJson(res)));

      var job = await res.json();
      setStatus('اتسجل الطلب… بنستنى الدور');
      var out = await pollFal(job, key, startedAt);
      var url = (out && out.video && out.video.url) || firstVideoUrl(out);
      if (!url) throw new Error('الخدمة رجعت رد من غير فيديو. جرب تاني.');

      if (el.outVideo) {
        el.outVideo.src = url;
        el.outVideo.hidden = false;
        el.outVideo.load();
      }
      if (el.frame) el.frame.hidden = false;
      if (el.skeleton) el.skeleton.hidden = true;
      if (el.result) el.result.hidden = false;
      if (el.actions) el.actions.hidden = false;
      if (el.meta) el.meta.textContent = prompt + ' · ' + (cfg.label || model);
      if (el.open) { el.open.href = url; el.open.hidden = false; }

      if (el.download) {
        el.download.href = url;
        el.download.setAttribute('download', 'mina-studio-' + stamp() + '.mp4');
        el.download.setAttribute('target', '_blank');
        el.download.textContent = 'فتح / تحميل';
      }
      // try to make it a one-click file download when the CDN allows it
      try {
        var blob = await fetch(url);
        if (blob.ok) {
          var b = await blob.blob();
          var obj = URL.createObjectURL(b);
          if (el.download) {
            el.download.href = obj;
            el.download.removeAttribute('target');
            el.download.textContent = 'تحميل';
          }
        }
      } catch (e) {}

      state.lastPrompt = prompt;
      setStatus('');
      el.result.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  /* ---------- history ---------- */

  function readHistory() {
    try { return JSON.parse(store.get(K_HIST) || '[]') || []; } catch (e) { return []; }
  }

  function saveHistory(item) {
    var list = readHistory();
    list = list.filter(function (x) { return x.url !== item.url; });
    list.unshift(item);
    store.set(K_HIST, JSON.stringify(list.slice(0, 12)));
    renderHistory();
  }

  function renderHistory() {
    var list = readHistory();
    if (!el.historyWrap || !el.history) return;
    if (!list.length) { el.historyWrap.hidden = true; el.history.innerHTML = ''; return; }
    el.historyWrap.hidden = false;
    el.history.innerHTML = '';
    list.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.title = item.prompt;
      var img = document.createElement('img');
      img.src = item.url;
      img.alt = item.prompt.slice(0, 60);
      img.loading = 'lazy';
      b.appendChild(img);
      b.addEventListener('click', function () {
        state.ratio = item.ratio || '1:1';
        el.ratios && $$('.chip', el.ratios).forEach(function (c) {
          c.classList.toggle('is-active', c.getAttribute('data-ratio') === state.ratio);
        });
        el.prompt.value = item.prompt;
        updateCount();
        if (el.outVideo) { el.outVideo.pause(); el.outVideo.hidden = true; }
        if (state.objUrl) { URL.revokeObjectURL(state.objUrl); state.objUrl = ''; }
        if (el.outImg) { el.outImg.src = item.url; el.outImg.hidden = false; }
        if (el.frame) el.frame.hidden = false;
        if (el.skeleton) el.skeleton.hidden = true;
        if (el.result) el.result.hidden = false;
        if (el.actions) el.actions.hidden = false;
        if (el.download) {
          el.download.href = item.url;
          el.download.setAttribute('download', 'mina-studio-' + stamp() + '.jpg');
          el.download.setAttribute('target', '_blank');
          el.download.textContent = 'فتح / تحميل';
        }
        if (el.open) el.open.href = item.url;
        if (el.meta) el.meta.textContent = item.prompt;
        if (el.empty) el.empty.hidden = true;
        el.result.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      el.history.appendChild(b);
    });
  }

  /* ---------- settings ---------- */

  function openSheet() {
    if (!el.sheet) return;
    el.falKey.value = store.get(K_FAL);
    el.pollKey.value = store.get(K_POLL);
    el.sheet.hidden = false;
    setTimeout(function () { el.falKey.focus(); }, 120);
  }

  function closeSheet() { if (el.sheet) el.sheet.hidden = true; }

  function refreshKeyState() {
    var has = !!store.get(K_FAL).trim();
    if (el.keyState) {
      el.keyState.textContent = has ? 'متصل' : 'مش مضاف';
      el.keyState.classList.toggle('on', has);
    }
    updateNotice();
  }

  /* ---------- wiring ---------- */

  function updateCount() {
    if (el.count) el.count.textContent = String(el.prompt.value.length) + ' حرف';
  }

  function init() {
    // segmented
    el.tabs.forEach(function (t) {
      t.addEventListener('click', function () { setMode(t.getAttribute('data-mode')); });
    });

    // prompt
    el.prompt.addEventListener('input', updateCount);
    el.prompt.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); go(); }
    });

    // ideas
    IDEAS.forEach(function (text) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'idea';
      b.textContent = text.length > 42 ? text.slice(0, 40) + '…' : text;
      b.addEventListener('click', function () {
        el.prompt.value = text;
        updateCount();
        el.prompt.focus();
      });
      el.ideas.appendChild(b);
    });

    // ratios
    $$('.chip', el.ratios).forEach(function (c) {
      c.addEventListener('click', function () {
        state.ratio = c.getAttribute('data-ratio');
        $$('.chip', el.ratios).forEach(function (x) { x.classList.toggle('is-active', x === c); });
      });
    });

    // notice
    noticeEl = document.createElement('div');
    noticeEl.className = 'notice';
    noticeEl.hidden = true;
    noticeEl.innerHTML = '<span>الفيديو محتاج مفتاح fal (مجاني التسجيل، بس التوليد مدفوع بالرصيد).</span>';
    var nb = document.createElement('button');
    nb.type = 'button';
    nb.textContent = 'ضيف المفتاح';
    nb.addEventListener('click', openSheet);
    noticeEl.appendChild(nb);
    el.go.parentNode.insertBefore(noticeEl, el.go);

    // go
    el.go.addEventListener('click', go);
    el.again.addEventListener('click', go);

    // settings
    el.openSettings.addEventListener('click', openSheet);
    el.closeSheet.addEventListener('click', closeSheet);
    el.sheet.addEventListener('click', function (e) { if (e.target === el.sheet) closeSheet(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
    el.saveKeys.addEventListener('click', function () {
      store.set(K_FAL, el.falKey.value.trim());
      store.set(K_POLL, el.pollKey.value.trim());
      refreshKeyState();
      closeSheet();
      toast('اتحفظت المفاتيح على جهازك ✅');
    });
    el.clearKeys.addEventListener('click', function () {
      store.del(K_FAL); store.del(K_POLL);
      el.falKey.value = ''; el.pollKey.value = '';
      refreshKeyState();
      toast('اتمسحت المفاتيح');
    });

    // history
    el.clearHistory.addEventListener('click', function () {
      store.del(K_HIST);
      renderHistory();
      toast('اتمسح السجل');
    });

    setMode('image');
    updateCount();
    refreshKeyState();
    renderHistory();
  }

  function go() {
    if (state.busy) return;
    if (state.mode === 'video') generateVideo(); else generateImage();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
