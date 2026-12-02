/* 얹다 — 글꼴 불러오기
 * 웹(https)에서는 fonts/ 폴더의 woff2를 불러오고,
 * 파일을 더블클릭해서 연 경우(file://)에는 브라우저가 글꼴 파일 요청을 막으므로
 * 같은 글꼴을 담은 js/font-embed-*.js를 스크립트로 읽어 등록한다.
 * 기본 글꼴(Pretendard)만 처음에 불러오고, 나머지는 쓰일 때 불러온다.
 */
(function (E) {
  'use strict';

  const jobs = {};

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error(src + ' 로딩 실패'));
      document.head.appendChild(s);
    });
  }

  function b64ToBuffer(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }

  /* 글꼴 하나를 불러온다. 같은 글꼴은 한 번만 불러오고, 끝나면 E.onFontLoaded를 부른다 */
  E.loadFont = function (family) {
    const f = E.FONTS[family];
    if (!f) return Promise.resolve(false);
    if (jobs[family]) return jobs[family];
    jobs[family] = (async function () {
      if (typeof FontFace === 'undefined' || !document.fonts) return false;
      const desc = { weight: f.weight, style: 'normal', display: 'swap' };
      try {
        let face;
        if (location.protocol === 'file:') {
          await loadScript('js/font-embed-' + f.key + '.js');
          const store = window.EONDA_FONTS_B64 || {};
          face = new FontFace(family, b64ToBuffer(store[f.key]), desc);
          delete store[f.key];
        } else {
          face = new FontFace(family, 'url("' + f.file + '") format("woff2")', desc);
        }
        await face.load();
        document.fonts.add(face);
        if (typeof E.onFontLoaded === 'function') E.onFontLoaded(family);
        return true;
      } catch (e) {
        console.warn('[얹다] "' + family + '" 글꼴을 불러오지 못해 대체 글꼴로 표시합니다:', e);
        return false;
      }
    })();
    return jobs[family];
  };

  E.isFontLoaded = function (family) {
    return !!jobs[family];
  };

  /* 디자인에서 쓰는 글꼴을 모두 불러온다 */
  E.loadDesignFonts = function (design) {
    const fams = new Set(['Pretendard']);
    for (const L of design.layers) if (L.type === 'text') fams.add(L.fontFamily || 'Pretendard');
    return Promise.all(Array.from(fams, (f) => E.loadFont(f)));
  };

  E.fontReady = E.loadFont('Pretendard');
})(window.Eonda);
