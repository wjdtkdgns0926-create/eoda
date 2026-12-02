/* 얹다 — 글꼴 불러오기
 * 웹(https)에서는 fonts/ 폴더의 woff2를 직접 불러오고,
 * 파일을 더블클릭해서 연 경우(file://)에는 브라우저가 글꼴 파일 요청을 막으므로
 * 같은 글꼴을 담은 js/font-embed.js를 스크립트로 읽어 등록한다.
 * 어느 쪽이든 같은 Pretendard 글꼴이라 결과는 같다.
 */
(function (E) {
  'use strict';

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

  E.fontReady = (async function () {
    if (typeof FontFace === 'undefined' || !document.fonts) return false;
    const desc = { weight: '45 920', style: 'normal', display: 'swap' };
    try {
      let face;
      if (location.protocol === 'file:') {
        await loadScript('js/font-embed.js');
        face = new FontFace('Pretendard', b64ToBuffer(window.EONDA_FONT_B64), desc);
        delete window.EONDA_FONT_B64;
      } else {
        face = new FontFace('Pretendard', 'url("fonts/PretendardVariable.woff2") format("woff2")', desc);
      }
      await face.load();
      document.fonts.add(face);
      return true;
    } catch (e) {
      console.warn('[얹다] 글꼴을 불러오지 못해 시스템 글꼴로 표시합니다:', e);
      return false;
    }
  })();
})(window.Eonda);
