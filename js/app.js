/* 얹다 — 화면 연결 */
(function (E) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('canvas');

  const S = {
    design: E.createDesign(),
    image: null,
    selectedId: null,
    activeTplId: null,
    lastInfo: []
  };
  E.state = S; // 디버깅·자동 검사용

  /* ---------- 렌더 ---------- */
  let rafId = 0;
  function renderNow() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    S.lastInfo = E.render(canvas, S);
    updateWarnings();
    updateMeta();
  }
  function scheduleRender() {
    if (!rafId) rafId = requestAnimationFrame(renderNow);
  }
  E.renderNow = renderNow;

  function selected() {
    let L = S.design.layers.find((l) => l.id === S.selectedId);
    if (!L) {
      L = S.design.layers.find((l) => l.type === 'text');
      if (!L) { L = E.createTextLayer({ content: '' }); S.design.layers.push(L); }
      S.selectedId = L.id;
    }
    return L;
  }

  function updateWarnings() {
    const L = selected();
    const info = S.lastInfo.find((i) => i.id === L.id);
    if (!info) return E.setStatus('textWarn', '');
    if (info.empty) E.setStatus('textWarn', '문구가 비어 있어요. 이미지에는 글자가 그려지지 않아요.', 'warn');
    else if (info.overflow) E.setStatus('textWarn', '문구가 글상자나 이미지 밖으로 넘쳐요(' + info.lineCount + '줄). 글자 크기·위치·폭을 조정하세요.', 'warn');
    else E.setStatus('textWarn', '');
  }

  function updateMeta() {
    const R = E.RATIOS[S.design.ratio];
    let s = R.label + ' · 출력 ' + R.w + '×' + R.h + 'px';
    if (S.image) s += ' · ' + S.image.name + ' (' + S.image.width + '×' + S.image.height + ')';
    $('stageMeta').textContent = s;
    $('dropHint').hidden = !!S.image;
  }

  /* ---------- 컨트롤 ↔ 상태 ---------- */
  function pct(v) { return (Math.round(v * 1000) / 10) + '%'; }

  function syncControls() {
    const L = selected();
    document.querySelectorAll('[data-ratio]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.ratio === S.design.ratio)));
    document.querySelectorAll('[data-align]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.align === L.align)));
    $('bgColor').value = S.design.background;
    if ($('txtContent').value !== L.content) $('txtContent').value = L.content;
    $('txtColor').value = L.color;
    $('rngSize').value = (L.fontSize * 100).toFixed(1);
    $('rngX').value = (L.x * 100).toFixed(1);
    $('rngY').value = (L.y * 100).toFixed(1);
    $('rngW').value = Math.round(L.width * 100);
    $('outSize').textContent = Math.round(L.fontSize * 1080) + 'px';
    $('outX').textContent = pct(L.x);
    $('outY').textContent = pct(L.y);
    $('outW').textContent = pct(L.width);
  }

  function edit(fn) {
    fn(selected());
    syncControls();
    scheduleRender();
  }

  function bindControls() {
    document.querySelectorAll('[data-ratio]').forEach((b) => b.addEventListener('click', () => {
      S.design.ratio = b.dataset.ratio;
      syncControls(); renderNow();
    }));
    document.querySelectorAll('[data-align]').forEach((b) => b.addEventListener('click', () => edit((L) => { L.align = b.dataset.align; })));

    $('bgColor').addEventListener('input', (e) => { S.design.background = e.target.value; scheduleRender(); });
    $('txtContent').addEventListener('input', (e) => edit((L) => { L.content = e.target.value.slice(0, E.SCHEMA_LIMITS.content); }));
    $('txtColor').addEventListener('input', (e) => edit((L) => { L.color = e.target.value; }));
    $('rngSize').addEventListener('input', (e) => edit((L) => { L.fontSize = E.clamp(+e.target.value / 100, 0.01, 0.4); }));
    $('rngX').addEventListener('input', (e) => edit((L) => { L.x = E.clamp(+e.target.value / 100, 0, 1); }));
    $('rngY').addEventListener('input', (e) => edit((L) => { L.y = E.clamp(+e.target.value / 100, 0, 1); }));
    $('rngW').addEventListener('input', (e) => edit((L) => { L.width = E.clamp(+e.target.value / 100, 0.05, 1); }));
  }

  /* ---------- 이미지 ---------- */
  async function openImageFile(file) {
    E.setStatus('imageStatus', '"' + file.name + '" 확인 중…');
    try {
      const img = await E.loadImageFile(file);
      if (S.image && S.image.url) URL.revokeObjectURL(S.image.url);
      S.image = img;
      E.setStatus('imageStatus', '불러옴: ' + img.name + ' · ' + img.kind.toUpperCase() + ' ' + img.width + '×' + img.height, 'ok');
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
      E.setStatus('imageStatus', '이미지를 뺐어요.');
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
    if (!S.design.layers.length) S.design.layers.push(E.createTextLayer({ content: '' }));
    S.selectedId = null;
    S.activeTplId = id;
    syncControls();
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
    const r = E.Templates.load();
    if (!r.ok) E.toast(r.message, 'warn');
    bindControls();
    bindImage();
    bindTemplates();
    $('btnDownload').addEventListener('click', download);
    syncControls();
    renderTplList();
    renderNow();
    // 글꼴이 준비되면 다시 그려서 대체 글꼴로 그려진 첫 화면을 바로잡는다
    Promise.resolve(E.fontReady).then(renderNow, renderNow);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', scheduleRender);
  }

  init();
})(window.Eonda);
