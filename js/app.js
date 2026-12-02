/* 얹다 — 화면 연결 */
(function (E) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('canvas');
  const wrap = $('canvasWrap');
  const PX = 1080; // 화면 표시용 기준 폭(px). 모든 출력 비율의 가로 폭과 같다

  const S = {
    design: E.createDesign(),
    image: null,
    selectedId: null,
    activeTplId: null,
    crop: null,      // 자르기 영역 (이미지마다 다르므로 템플릿에는 넣지 않음)
    lastInfo: []
  };
  E.state = S; // 디버깅·자동 검사용

  /* ---------- 렌더 ---------- */
  let rafId = 0;
  function renderNow() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    if (E.Crop && E.Crop.active) return; // 자르기 중에는 자르기 화면을 유지
    S.lastInfo = E.render(canvas, S);
    updateWarnings();
    updateMeta();
    updateCropStatus();
    updateSelectionBox();
  }
  function scheduleRender() {
    if (!rafId) rafId = requestAnimationFrame(renderNow);
  }
  E.renderNow = renderNow;

  /* ---------- 선택 ---------- */
  function selected() {
    const L = S.design.layers.find((l) => l.id === S.selectedId);
    if (L) return L;
    const first = S.design.layers[S.design.layers.length - 1] || null; // 가장 앞 레이어
    S.selectedId = first ? first.id : null;
    return first;
  }

  function select(id) {
    S.selectedId = id;
    syncControls();
    renderLayerList();
    updateWarnings();
    updateSelectionBox();
  }

  function infoOf(id) { return S.lastInfo.find((i) => i.id === id); }

  function updateWarnings() {
    const L = selected();
    const info = L && infoOf(L.id);
    E.setStatus('stkWarn', '');
    if (!info) return E.setStatus('textWarn', '');
    if (L.type === 'sticker') {
      E.setStatus('textWarn', '');
      return E.setStatus('stkWarn', info.overflow ? '스티커 일부가 이미지 밖으로 나가 잘려요.' : '', 'warn');
    }
    if (info.empty) E.setStatus('textWarn', '문구가 비어 있어요. 이미지에는 글자가 그려지지 않아요.', 'warn');
    else if (info.overflow) E.setStatus('textWarn', '문구가 글상자나 이미지 밖으로 넘쳐요(' + info.lineCount + '줄). 글자 크기·위치·폭을 조정하세요.', 'warn');
    else E.setStatus('textWarn', '');
  }

  function updateMeta() {
    const R = E.RATIOS[S.design.ratio];
    let s = R.label + ' · 출력 ' + R.w + '×' + R.h + 'px';
    if (S.image) s += ' · ' + S.image.name + ' (' + S.image.width + '×' + S.image.height + ')';
    if (S.image && S.crop) s += ' · 자르기 ' + Math.round(S.crop.w * S.image.width) + '×' + Math.round(S.crop.h * S.image.height);
    $('stageMeta').textContent = s;
    $('dropHint').hidden = !!S.image;
  }

  function updateCropStatus() {
    if (!S.image || !S.crop) return E.setStatus('cropStatus', '');
    const mis = E.cropMismatch(S.image, S.crop, S.design.ratio);
    E.setStatus('cropStatus', '자르기 적용됨 (원본의 ' + Math.round(S.crop.w * 100) + '% × ' + Math.round(S.crop.h * 100) + '%)' +
      (mis ? ' · 자른 영역 비율이 출력 비율과 달라 가장자리가 조금 더 잘려요.' : ''), mis ? 'warn' : 'ok');
  }

  /* 캔버스 위 점선 테두리(DOM). 캔버스에 그리지 않으므로 저장 파일에는 남지 않는다 */
  function updateSelectionBox() {
    const box = $('selBox');
    const L = selected();
    const info = L && infoOf(L.id);
    if (!info || L.hidden || (E.Crop && E.Crop.active)) { box.hidden = true; return; }
    const k = canvas.clientWidth / canvas.width;
    const b = info.bounds;
    const m = 4;
    box.style.left = (b.left * k - m) + 'px';
    box.style.top = (b.top * k - m) + 'px';
    box.style.width = ((b.right - b.left) * k + m * 2) + 'px';
    box.style.height = ((b.bottom - b.top) * k + m * 2) + 'px';
    box.hidden = false;
  }

  /* ---------- 레이어 목록 ---------- */
  function renderLayerList() {
    const ul = $('layerList');
    ul.textContent = '';
    const layers = S.design.layers;
    const cur = selected();
    for (let i = layers.length - 1; i >= 0; i--) {
      const L = layers[i];
      const li = document.createElement('li');
      li.className = 'layer-item';
      li.dataset.id = L.id;
      li.tabIndex = 0;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(!!cur && cur.id === L.id));
      const kind = document.createElement('span');
      const isSticker = L.type === 'sticker';
      kind.className = 'kind' + (isSticker ? ' emoji' : '');
      kind.textContent = isSticker ? L.char : 'T';
      const label = document.createElement('span');
      const text = isSticker ? '스티커' : E.layerLabel(L);
      label.className = 'label' + (!isSticker && L.content.trim() === '' ? ' empty' : '');
      label.textContent = text;
      li.append(kind, label);
      li.addEventListener('click', () => select(L.id));
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(L.id); } });
      ul.appendChild(li);
    }
    if (!layers.length) {
      const li = document.createElement('li');
      li.className = 'tpl-empty';
      li.textContent = '레이어가 없어요. "+ 문구"로 추가하세요.';
      ul.appendChild(li);
    }
    $('layerCount').textContent = layers.length + ' / ' + E.MAX_LAYERS;
    $('btnAddText').disabled = layers.length >= E.MAX_LAYERS;
    $('btnAddSticker').disabled = layers.length >= E.MAX_LAYERS;
    $('btnDupLayer').disabled = !cur || layers.length >= E.MAX_LAYERS;
    $('btnDelLayer').disabled = !cur;
  }

  function addText() {
    if (S.design.layers.length >= E.MAX_LAYERS) return E.toast('레이어는 최대 ' + E.MAX_LAYERS + '개까지예요.', 'warn');
    const n = S.design.layers.filter((l) => l.type === 'text').length;
    const L = E.createTextLayer({ content: '새 문구 ' + (n + 1), y: E.clamp(0.5 + (n % 5) * 0.06 - 0.12, 0.08, 0.92), fontSize: 0.06 });
    S.design.layers.push(L);
    select(L.id);
    renderNow();
    $('txtContent').focus();
    $('txtContent').select();
  }

  function addSticker(ch) {
    if (S.design.layers.length >= E.MAX_LAYERS) return E.toast('레이어는 최대 ' + E.MAX_LAYERS + '개까지예요.', 'warn');
    const n = S.design.layers.filter((l) => l.type === 'sticker').length;
    const L = E.createStickerLayer({ char: ch || E.STICKERS[n % E.STICKERS.length], x: E.clamp(0.82 - (n % 4) * 0.12, 0.1, 0.9), y: E.clamp(0.16 + Math.floor(n / 4) * 0.12, 0.1, 0.9) });
    S.design.layers.push(L);
    select(L.id);
    renderNow();
  }

  function duplicateLayer() {
    const L = selected();
    if (!L || S.design.layers.length >= E.MAX_LAYERS) return;
    const copy = E.clone(L);
    copy.id = E.uuid();
    copy.y = E.clamp(L.y + 0.05, 0, 1);
    const idx = S.design.layers.findIndex((l) => l.id === L.id);
    S.design.layers.splice(idx + 1, 0, copy);
    select(copy.id);
    renderNow();
  }

  function deleteLayer() {
    const L = selected();
    if (!L) return;
    const idx = S.design.layers.findIndex((l) => l.id === L.id);
    S.design.layers.splice(idx, 1);
    const next = S.design.layers[Math.min(idx, S.design.layers.length - 1)];
    S.selectedId = next ? next.id : null;
    select(S.selectedId);
    renderNow();
    E.toast('레이어를 삭제했어요: ' + E.layerLabel(L), 'ok');
  }

  /* ---------- 컨트롤 ↔ 상태 ---------- */
  function pct(v) { return (Math.round(v * 1000) / 10) + '%'; }
  function px(v) { return (Math.round(v * PX * 10) / 10) + 'px'; }
  function setVal(id, v) { const el = $(id); if (document.activeElement !== el || el.type !== 'range') el.value = v; }

  function syncControls() {
    document.querySelectorAll('[data-ratio]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.ratio === S.design.ratio)));
    $('bgColor').value = S.design.background;
    syncImageControls();

    const L = selected();
    const isSticker = !!L && L.type === 'sticker';
    $('textCard').hidden = isSticker;
    $('stickerCard').hidden = !isSticker;
    if (isSticker) return syncSticker(L);

    $('textFields').disabled = !L;
    $('noLayerHint').textContent = L ? '' : '편집할 레이어가 없어요. 왼쪽에서 "+ 문구"나 "+ 스티커"를 눌러 추가하세요.';
    $('noLayerHint').className = 'status' + (L ? '' : ' warn');
    $('selName').textContent = L ? '· ' + E.layerLabel(L) : '';
    if (!L) return;

    document.querySelectorAll('[data-align]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.align === L.align)));
    if ($('txtContent').value !== L.content) $('txtContent').value = L.content;
    $('txtColor').value = L.color;
    $('selFont').value = L.fontFamily;
    const variable = (E.FONTS[L.fontFamily] || E.FONTS.Pretendard).variable;
    $('selWeight').disabled = !variable;
    $('selWeight').title = variable ? '' : '이 글꼴은 굵기가 하나뿐이에요.';
    $('selWeight').value = String(E.WEIGHTS.reduce((a, w) => (Math.abs(w - L.fontWeight) < Math.abs(a - L.fontWeight) ? w : a), 800));
    setVal('rngSize', (L.fontSize * 100).toFixed(1));
    setVal('rngX', (L.x * 100).toFixed(1));
    setVal('rngY', (L.y * 100).toFixed(1));
    setVal('rngW', Math.round(L.width * 100));
    setVal('rngLH', L.lineHeight);
    $('outSize').textContent = Math.round(L.fontSize * PX) + 'px';
    $('outX').textContent = pct(L.x);
    $('outY').textContent = pct(L.y);
    $('outW').textContent = pct(L.width);
    $('outLH').textContent = (+L.lineHeight).toFixed(2);

    $('chkStroke').checked = L.stroke.enabled;
    $('strokeColor').value = L.stroke.color;
    setVal('rngStroke', +(L.stroke.width * PX).toFixed(1));
    $('outStroke').textContent = px(L.stroke.width);

    $('chkShadow').checked = L.shadow.enabled;
    $('shadowColor').value = L.shadow.color;
    setVal('rngBlur', Math.round(L.shadow.blur * PX));
    setVal('rngDist', Math.round(Math.hypot(L.shadow.x, L.shadow.y) * PX));
    $('outBlur').textContent = px(L.shadow.blur);
    $('outDist').textContent = px(Math.hypot(L.shadow.x, L.shadow.y));

    $('chkBox').checked = L.box.enabled;
    $('boxColor').value = L.box.color;
    setVal('rngBoxOp', Math.round(L.box.opacity * 100));
    setVal('rngBoxPad', Math.round(L.box.padding * PX));
    setVal('rngBoxRad', Math.round(L.box.radius * PX));
    $('outBoxOp').textContent = Math.round(L.box.opacity * 100) + '%';
    $('outBoxPad').textContent = px(L.box.padding);
    $('outBoxRad').textContent = px(L.box.radius);
  }

  function syncSticker(L) {
    $('stkName').textContent = '· ' + L.char;
    document.querySelectorAll('#emojiGrid button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.ch === L.char)));
    if (document.activeElement !== $('stkCustom')) $('stkCustom').value = E.STICKERS.includes(L.char) ? '' : L.char;
    setVal('rngStk', (L.size * 100).toFixed(1));
    setVal('rngStkX', (L.x * 100).toFixed(1));
    setVal('rngStkY', (L.y * 100).toFixed(1));
    $('outStk').textContent = Math.round(L.size * PX) + 'px';
    $('outStkX').textContent = pct(L.x);
    $('outStkY').textContent = pct(L.y);
  }

  function syncImageControls() {
    const a = S.design.adjust, o = S.design.overlay;
    const sgn = (v) => (v > 0 ? '+' : '') + Math.round(v * 100);
    setVal('rngBright', Math.round(a.brightness * 100));
    setVal('rngContrast', Math.round(a.contrast * 100));
    setVal('rngSat', Math.round(a.saturation * 100));
    $('outBright').textContent = sgn(a.brightness);
    $('outContrast').textContent = sgn(a.contrast);
    $('outSat').textContent = sgn(a.saturation);
    $('chkGray').checked = a.grayscale;
    $('rngSat').disabled = a.grayscale;
    $('ovType').value = o.type;
    $('ovColor').value = o.color;
    setVal('rngOv', Math.round(o.opacity * 100));
    $('outOv').textContent = Math.round(o.opacity * 100) + '%';
    $('btnCrop').disabled = !S.image;
  }

  function edit(fn, type) {
    const L = selected();
    if (!L || (type && L.type !== type)) return;
    fn(L);
    syncControls();
    scheduleRender();
  }

  function bindRange(id, fn, type) { $(id).addEventListener('input', (e) => edit((L) => fn(L, +e.target.value), type || 'text')); }
  function editDesign(fn) { fn(S.design); syncControls(); scheduleRender(); }

  function bindControls() {
    document.querySelectorAll('[data-ratio]').forEach((b) => b.addEventListener('click', () => {
      S.design.ratio = b.dataset.ratio;
      S.crop = E.cropForRatio(S.image, S.crop, S.design.ratio);
      syncControls(); renderNow();
    }));
    document.querySelectorAll('[data-align]').forEach((b) => b.addEventListener('click', () => edit((L) => { L.align = b.dataset.align; }, 'text')));

    $('bgColor').addEventListener('input', (e) => { S.design.background = e.target.value; scheduleRender(); });
    $('txtContent').addEventListener('input', (e) => {
      edit((L) => { L.content = e.target.value.slice(0, E.SCHEMA_LIMITS.content); }, 'text');
      renderLayerList();
    });
    $('txtColor').addEventListener('input', (e) => edit((L) => { L.color = e.target.value; }, 'text'));
    $('selWeight').addEventListener('change', (e) => edit((L) => { L.fontWeight = +e.target.value; }, 'text'));
    bindRange('rngSize', (L, v) => { L.fontSize = E.clamp(v / 100, 0.01, 0.4); });
    bindRange('rngX', (L, v) => { L.x = E.clamp(v / 100, 0, 1); });
    bindRange('rngY', (L, v) => { L.y = E.clamp(v / 100, 0, 1); });
    bindRange('rngW', (L, v) => { L.width = E.clamp(v / 100, 0.05, 1); });
    bindRange('rngLH', (L, v) => { L.lineHeight = E.clamp(v, 0.8, 3); });

    $('chkStroke').addEventListener('change', (e) => edit((L) => { L.stroke.enabled = e.target.checked; }, 'text'));
    $('strokeColor').addEventListener('input', (e) => edit((L) => { L.stroke.color = e.target.value; L.stroke.enabled = true; }, 'text'));
    bindRange('rngStroke', (L, v) => { L.stroke.width = E.clamp(v / PX, 0, 0.05); L.stroke.enabled = true; });

    $('chkShadow').addEventListener('change', (e) => edit((L) => { L.shadow.enabled = e.target.checked; }, 'text'));
    $('shadowColor').addEventListener('input', (e) => edit((L) => { L.shadow.color = e.target.value; L.shadow.enabled = true; }, 'text'));
    bindRange('rngBlur', (L, v) => { L.shadow.blur = E.clamp(v / PX, 0, 0.1); L.shadow.enabled = true; });
    bindRange('rngDist', (L, v) => { L.shadow.x = 0; L.shadow.y = E.clamp(v / PX, 0, 0.1); L.shadow.enabled = true; });

    $('chkBox').addEventListener('change', (e) => edit((L) => { L.box.enabled = e.target.checked; }, 'text'));
    $('boxColor').addEventListener('input', (e) => edit((L) => { L.box.color = e.target.value; L.box.enabled = true; }, 'text'));
    bindRange('rngBoxOp', (L, v) => { L.box.opacity = E.clamp(v / 100, 0, 1); L.box.enabled = true; });
    bindRange('rngBoxPad', (L, v) => { L.box.padding = E.clamp(v / PX, 0, 0.1); L.box.enabled = true; });
    bindRange('rngBoxRad', (L, v) => { L.box.radius = E.clamp(v / PX, 0, 0.1); L.box.enabled = true; });

    $('selFont').addEventListener('change', (e) => edit((L) => { L.fontFamily = e.target.value; E.loadFont(L.fontFamily); }, 'text'));

    // 이미지 보정·오버레이 (디자인 전체에 적용, 템플릿에 저장됨)
    const adj = (id, key) => $(id).addEventListener('input', (e) => editDesign((d) => { d.adjust[key] = E.clamp(+e.target.value / 100, -1, 1); }));
    adj('rngBright', 'brightness');
    adj('rngContrast', 'contrast');
    adj('rngSat', 'saturation');
    $('chkGray').addEventListener('change', (e) => editDesign((d) => { d.adjust.grayscale = e.target.checked; }));
    $('btnAdjReset').addEventListener('click', () => editDesign((d) => { d.adjust = E.defaultAdjust(); }));
    $('ovType').addEventListener('change', (e) => editDesign((d) => { d.overlay.type = e.target.value; }));
    $('ovColor').addEventListener('input', (e) => editDesign((d) => { d.overlay.color = e.target.value; if (d.overlay.type === 'none') d.overlay.type = 'bottom'; }));
    $('rngOv').addEventListener('input', (e) => editDesign((d) => { d.overlay.opacity = E.clamp(+e.target.value / 100, 0, 1); if (d.overlay.type === 'none') d.overlay.type = 'bottom'; }));

    // 스티커
    const grid = $('emojiGrid');
    for (const ch of E.STICKERS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = ch;
      b.dataset.ch = ch;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', '스티커 ' + ch);
      b.addEventListener('click', () => { edit((L) => { L.char = ch; }, 'sticker'); renderLayerList(); });
      grid.appendChild(b);
    }
    $('stkCustom').addEventListener('input', (e) => {
      const v = e.target.value.trim();
      if (!v) return E.setStatus('stkWarn', '');
      const n = E.graphemes(v).length;
      if (n > 3) return E.setStatus('stkWarn', '스티커는 1~3자까지만 넣을 수 있어요.', 'warn');
      E.setStatus('stkWarn', '');
      edit((L) => { L.char = v; }, 'sticker');
      renderLayerList();
    });
    bindRange('rngStk', (L, v) => { L.size = E.clamp(v / 100, 0.02, 0.6); }, 'sticker');
    bindRange('rngStkX', (L, v) => { L.x = E.clamp(v / 100, 0, 1); }, 'sticker');
    bindRange('rngStkY', (L, v) => { L.y = E.clamp(v / 100, 0, 1); }, 'sticker');

    $('btnAddSticker').addEventListener('click', () => addSticker());
    $('btnCrop').addEventListener('click', () => E.Crop.enter());
    $('btnAddText').addEventListener('click', addText);
    $('btnDupLayer').addEventListener('click', duplicateLayer);
    $('btnDelLayer').addEventListener('click', deleteLayer);
  }

  /* ---------- 캔버스에서 끌어 옮기기 ---------- */
  const SNAP = 0.012;
  let drag = null;

  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * canvas.width, y: (e.clientY - r.top) / r.height * canvas.height };
  }

  function hitTest(p) {
    const tol = 10;
    const layers = S.design.layers;
    for (let i = layers.length - 1; i >= 0; i--) {
      const L = layers[i];
      if (L.hidden) continue;
      const info = infoOf(L.id);
      if (!info) continue;
      const b = info.bounds;
      if (p.x >= b.left - tol && p.x <= b.right + tol && p.y >= b.top - tol && p.y <= b.bottom + tol) return L;
    }
    return null;
  }

  function showGuides(v, h) {
    $('guideV').hidden = !v;
    $('guideH').hidden = !h;
    if (v || h) {
      const k = canvas.clientWidth / canvas.width;
      $('guideV').style.left = (canvas.width / 2 * k) + 'px';
      $('guideH').style.top = (canvas.height / 2 * k) + 'px';
      $('guideV').style.height = canvas.clientHeight + 'px';
      $('guideH').style.width = canvas.clientWidth + 'px';
    }
  }

  function bindDrag() {
    wrap.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button') || E.Crop.active) return;
      const p = canvasPoint(e);
      const L = hitTest(p);
      wrap.focus({ preventScroll: true });
      if (!L) return;
      if (L.id !== S.selectedId) select(L.id);
      drag = { id: L.id, p0: p, x0: L.x, y0: L.y, moved: false };
      wrap.setPointerCapture(e.pointerId);
      wrap.classList.add('dragging-layer');
      e.preventDefault();
    });
    wrap.addEventListener('pointermove', (e) => {
      if (E.Crop.active) return;
      const p = canvasPoint(e);
      if (!drag) {
        wrap.classList.toggle('can-drag', !!hitTest(p));
        return;
      }
      const L = S.design.layers.find((l) => l.id === drag.id);
      if (!L) return;
      let nx = drag.x0 + (p.x - drag.p0.x) / canvas.width;
      let ny = drag.y0 + (p.y - drag.p0.y) / canvas.height;
      const sv = Math.abs(nx - 0.5) < SNAP && !e.altKey;
      const sh = Math.abs(ny - 0.5) < SNAP && !e.altKey;
      if (sv) nx = 0.5;
      if (sh) ny = 0.5;
      L.x = E.clamp(nx, 0, 1);
      L.y = E.clamp(ny, 0, 1);
      drag.moved = true;
      showGuides(sv, sh);
      syncControls();
      scheduleRender();
    });
    const end = () => {
      if (!drag) return;
      drag = null;
      wrap.classList.remove('dragging-layer');
      showGuides(false, false);
    };
    wrap.addEventListener('pointerup', end);
    wrap.addEventListener('pointercancel', end);
    window.addEventListener('resize', updateSelectionBox);
  }

  /* ---------- 키보드 ---------- */
  function isTyping(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable ||
      (tag === 'INPUT' && !['button', 'checkbox', 'radio', 'color', 'file'].includes(el.type));
  }

  function bindKeys() {
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    document.addEventListener('keydown', (e) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey || E.Crop.active) return;
      const d = dirs[e.key];
      if (!d) return;
      const L = selected();
      if (!L) return;
      e.preventDefault();
      const step = e.shiftKey ? 0.05 : 0.005;
      edit((l) => {
        l.x = E.clamp(+(l.x + d[0] * step).toFixed(4), 0, 1);
        l.y = E.clamp(+(l.y + d[1] * step).toFixed(4), 0, 1);
      });
    });
  }

  /* ---------- 이미지 ---------- */
  async function openImageFile(file) {
    E.setStatus('imageStatus', '"' + file.name + '" 확인 중…');
    try {
      const img = await E.loadImageFile(file);
      if (S.image && S.image.url) URL.revokeObjectURL(S.image.url);
      S.image = img;
      S.crop = null;
      E.setStatus('imageStatus', '불러옴: ' + img.name + ' · ' + img.kind.toUpperCase() + ' ' + img.width + '×' + img.height, 'ok');
      syncControls();
      renderNow();
    } catch (err) {
      const msg = err && err.userFacing ? err.message : '파일을 불러오지 못했어요. PNG 또는 JPEG 이미지를 골라주세요.';
      E.setStatus('imageStatus', '거부됨: ' + msg + ' 지금 작업은 그대로예요.', 'err');
      E.toast(msg, 'err');
    }
  }

  function bindImage() {
    const input = $('fileImage');
    document.querySelectorAll('[data-action="open-image"]').forEach((b) => b.addEventListener('click', () => input.click()));
    input.addEventListener('change', () => {
      const f = input.files && input.files[0];
      input.value = '';
      if (f) openImageFile(f);
    });
    $('btnClearImage').addEventListener('click', () => {
      if (!S.image) return;
      URL.revokeObjectURL(S.image.url);
      S.image = null;
      S.crop = null;
      E.setStatus('imageStatus', '이미지를 뺐어요.');
      syncControls();
      renderNow();
    });

    // 창 전체에서 끌어다 놓기를 받아, 브라우저가 파일을 열어 작업이 날아가는 일을 막는다
    const stage = $('stage');
    let depth = 0;
    window.addEventListener('dragenter', (e) => { if (hasFiles(e)) { e.preventDefault(); depth++; stage.classList.add('dragging'); } });
    window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) stage.classList.remove('dragging'); });
    window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0; stage.classList.remove('dragging');
      const files = e.dataTransfer.files;
      if (!files.length) return;
      if (files.length > 1) E.toast('여러 파일 중 첫 번째 파일만 불러와요.', 'warn');
      const f = files[0];
      if (/\.json$/i.test(f.name) || f.type === 'application/json') importJsonFile(f);
      else openImageFile(f);
    });
  }
  function hasFiles(e) {
    return e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  }

  /* ---------- 다운로드 ---------- */
  async function download() {
    if (E.Crop.active) return E.toast('자르기를 적용하거나 취소한 뒤 저장해 주세요.', 'warn');
    const btn = $('btnDownload');
    btn.disabled = true;
    try {
      await E.ensureFonts(S.design);
      renderNow();
      const fmt = $('fmt').value === 'jpeg' ? 'jpeg' : 'png';
      const type = fmt === 'jpeg' ? 'image/jpeg' : 'image/png';
      const blob = await new Promise((res) => canvas.toBlob(res, type, 0.92));
      if (!blob) throw new Error('이미지를 만들지 못했어요.');
      const name = 'eonda-' + S.design.ratio.replace(':', 'x') + '-' + E.stamp() + '.' + (fmt === 'jpeg' ? 'jpg' : 'png');
      E.downloadBlob(blob, name);
      E.toast('저장했어요: ' + name + ' (' + canvas.width + '×' + canvas.height + ')', 'ok');
    } catch (e) {
      E.toast('저장에 실패했어요: ' + e.message, 'err');
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- 템플릿 ---------- */
  function fmtDate(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function renderTplList() {
    const ul = $('tplList');
    ul.textContent = '';
    const all = E.Templates.all();
    if (!all.length) {
      const li = document.createElement('li');
      li.className = 'tpl-empty';
      li.textContent = '저장된 템플릿이 없어요.';
      ul.appendChild(li);
    }
    for (const t of all) {
      const li = document.createElement('li');
      li.className = 'tpl-item' + (t.id === S.activeTplId ? ' active' : '');
      li.dataset.id = t.id;

      const name = document.createElement('input');
      name.type = 'text';
      name.value = t.name;
      name.maxLength = E.SCHEMA_LIMITS.name;
      name.setAttribute('aria-label', '템플릿 이름');
      name.addEventListener('change', () => {
        const v = name.value.trim();
        if (!v) { name.value = t.name; return E.toast('이름은 비울 수 없어요.', 'warn'); }
        try { E.Templates.update(t.id, { name: v }); E.toast('이름을 바꿨어요: ' + v, 'ok'); renderTplList(); }
        catch (e) { name.value = t.name; E.toast(e.message, 'err'); }
      });
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });

      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(
        mkBtn('불러오기', 'load', () => loadTemplate(t.id)),
        mkBtn('덮어쓰기', 'save', () => overwriteTemplate(t.id)),
        mkBtn('삭제', 'delete', () => deleteTemplate(t.id), 'danger')
      );

      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = t.ratio + ' · 레이어 ' + t.layers.length + '개 · 수정 ' + fmtDate(t.updatedAt);

      li.append(name, actions, meta);
      ul.appendChild(li);
    }
    $('tplCount').textContent = '저장된 템플릿 ' + all.length + '개';
  }

  function mkBtn(label, act, fn, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset.act = act;
    if (cls) b.className = cls;
    b.addEventListener('click', fn);
    return b;
  }

  function createTemplate() {
    const input = $('tplName');
    const name = input.value.trim() || ('템플릿 ' + (E.Templates.count() + 1));
    try {
      const t = E.Templates.create(name, S.design);
      S.activeTplId = t.id;
      input.value = '';
      renderTplList();
      E.toast('템플릿을 저장했어요: ' + t.name, 'ok');
    } catch (e) {
      E.toast('저장하지 못했어요: ' + e.message, 'err');
    }
  }

  function loadTemplate(id) {
    const t = E.Templates.get(id);
    if (!t) return E.toast('템플릿을 찾을 수 없어요.', 'err');
    S.design = E.designOf(t);
    E.loadDesignFonts(S.design);
    S.selectedId = null;
    S.activeTplId = id;
    syncControls();
    renderLayerList();
    renderNow();
    renderTplList();
    E.toast('불러왔어요: ' + t.name, 'ok');
  }

  function overwriteTemplate(id) {
    const t = E.Templates.get(id);
    if (!t) return;
    try {
      E.Templates.update(id, E.designOf(S.design));
      S.activeTplId = id;
      renderTplList();
      E.toast('현재 편집 내용으로 덮어썼어요: ' + t.name, 'ok');
    } catch (e) { E.toast('수정하지 못했어요: ' + e.message, 'err'); }
  }

  function deleteTemplate(id) {
    const t = E.Templates.get(id);
    if (!t) return;
    if (!window.confirm('"' + t.name + '" 템플릿을 삭제할까요?')) return;
    try {
      E.Templates.remove(id);
      if (S.activeTplId === id) S.activeTplId = null;
      renderTplList();
      E.toast('삭제했어요: ' + t.name, 'ok');
    } catch (e) { E.toast(e.message, 'err'); }
  }

  /* ---------- JSON ---------- */
  function exportJson() {
    const data = E.Templates.exportData();
    if (!data.templates.length) return E.toast('내보낼 템플릿이 없어요.', 'warn');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const name = 'eonda-templates-' + E.stamp() + '.json';
    E.downloadBlob(blob, name);
    E.setStatus('ioStatus', '내보냄: ' + name + ' (템플릿 ' + data.templates.length + '개)', 'ok');
  }

  async function importJsonFile(file) {
    const before = E.Templates.count();
    const fail = (msg) => {
      E.setStatus('ioStatus', '가져오기 거부: ' + msg + ' 기존 템플릿 ' + before + '개는 그대로예요.', 'err');
      E.toast('가져오기 거부: ' + msg, 'err');
    };
    if (file.size > 2 * 1024 * 1024) return fail('2MB를 넘는 파일은 가져올 수 없어요.');
    let text;
    try { text = await file.text(); } catch (e) { return fail('파일을 읽을 수 없어요.'); }
    let data;
    try { data = JSON.parse(text); } catch (e) { return fail('JSON 구문 오류예요 (' + e.message + ').'); }
    const r = E.Templates.importData(data);
    if (!r.ok) {
      const more = r.errors.length > 1 ? ' 외 ' + (r.errors.length - 1) + '건' : '';
      return fail(r.errors[0] + more);
    }
    renderTplList();
    const msg = '가져오기 완료: ' + r.before + '개 → ' + r.after + '개 (추가 ' + r.added + ', 덮어쓰기 ' + r.replaced + ')';
    E.setStatus('ioStatus', msg, 'ok');
    E.toast(msg, 'ok');
  }

  function bindTemplates() {
    $('btnTplCreate').addEventListener('click', createTemplate);
    $('tplName').addEventListener('keydown', (e) => { if (e.key === 'Enter') createTemplate(); });
    $('btnExport').addEventListener('click', exportJson);
    const fj = $('fileJson');
    $('btnImport').addEventListener('click', () => fj.click());
    fj.addEventListener('change', () => {
      const f = fj.files && fj.files[0];
      fj.value = '';
      if (f) importJsonFile(f);
    });
  }

  /* ---------- 시작 ---------- */
  function init() {
    const fs = $('selFont');
    for (const name in E.FONTS) {
      const o = document.createElement('option');
      o.value = name;
      o.textContent = E.FONTS[name].label;
      fs.appendChild(o);
    }
    E.onFontLoaded = () => scheduleRender();
    E.Crop.init({
      state: S, canvas: canvas, wrap: wrap,
      onEnter: () => { $('selBox').hidden = true; $('dropHint').hidden = true; },
      onExit: () => { syncControls(); renderNow(); }
    });
    const r = E.Templates.load();
    if (!r.ok) E.toast(r.message, 'warn');
    bindControls();
    bindDrag();
    bindKeys();
    bindImage();
    bindTemplates();
    $('btnDownload').addEventListener('click', download);
    syncControls();
    renderLayerList();
    renderTplList();
    renderNow();
    // 글꼴이 준비되면 다시 그려서 대체 글꼴로 그려진 첫 화면을 바로잡는다
    Promise.resolve(E.fontReady).then(renderNow, renderNow);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', scheduleRender);
  }

  init();
})(window.Eonda);
