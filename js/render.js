/* 얹다 — 단일 렌더 함수
 * 미리보기와 다운로드는 같은 캔버스, 같은 함수, 같은 출력 해상도를 쓴다.
 * 화면에서는 CSS로 축소해서 보여줄 뿐이라 두 결과가 어긋날 수 없다.
 * 모든 위치·크기는 0~1 비율 값이라 비율을 바꿔도 레이아웃이 유지된다.
 */
(function (E) {
  'use strict';

  E.fontString = function (L, px) {
    const f = E.FONTS[L.fontFamily] || E.FONTS.Pretendard;
    return (L.fontWeight || 700) + ' ' + px.toFixed(2) + 'px ' + f.css;
  };

  function drawImageCover(ctx, img, W, H) {
    const iw = img.width, ih = img.height;
    const scale = Math.max(W / iw, H / ih);
    const dw = iw * scale, dh = ih * scale;
    ctx.drawImage(img.el, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  function drawTextLayer(ctx, L, W, H) {
    const px = L.fontSize * W;
    const boxW = L.width * W;
    ctx.font = E.fontString(L, px);
    const lines = E.wrapText(ctx, L.content, boxW);
    const lh = px * (L.lineHeight || 1.3);
    const totalH = lines.length * lh;
    const cx = L.x * W, cy = L.y * H;
    const ax = L.align === 'left' ? -boxW / 2 : (L.align === 'right' ? boxW / 2 : 0);

    let widest = 0;
    for (const ln of lines) widest = Math.max(widest, ctx.measureText(ln).width);
    const isEmpty = L.content.trim() === '';

    if (!isEmpty && !L.hidden) {
      ctx.save();
      ctx.translate(cx, cy);
      if (L.rotation) ctx.rotate(L.rotation * Math.PI / 180);
      ctx.textAlign = L.align;
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      const sh = L.shadow && L.shadow.enabled;
      const st = L.stroke && L.stroke.enabled;
      const setShadow = (on) => {
        ctx.shadowColor = on ? L.shadow.color : 'transparent';
        ctx.shadowBlur = on ? L.shadow.blur * W : 0;
        ctx.shadowOffsetX = on ? L.shadow.x * W : 0;
        ctx.shadowOffsetY = on ? L.shadow.y * W : 0;
      };

      lines.forEach((ln, i) => {
        const y = -totalH / 2 + lh * (i + 0.5);
        if (st) {
          setShadow(sh);
          ctx.strokeStyle = L.stroke.color;
          ctx.lineWidth = L.stroke.width * W * 2;
          ctx.strokeText(ln, ax, y);
          setShadow(false);
        } else {
          setShadow(sh);
        }
        ctx.fillStyle = L.color;
        ctx.fillText(ln, ax, y);
      });
      ctx.restore();
    }

    const bounds = { left: cx - boxW / 2, right: cx + boxW / 2, top: cy - totalH / 2, bottom: cy + totalH / 2 };
    const overflow = !isEmpty && (widest > boxW + 0.5 || bounds.top < 0 || bounds.bottom > H || bounds.left < 0 || bounds.right > W);
    return { id: L.id, lines: lines, lineCount: lines.length, bounds: bounds, overflow: overflow, empty: isEmpty };
  }

  /* state = { design, image } → 레이어별 배치 결과 목록 */
  E.render = function (canvas, state) {
    const R = E.RATIOS[state.design.ratio] || E.RATIOS['4:5'];
    if (canvas.width !== R.w) canvas.width = R.w;
    if (canvas.height !== R.h) canvas.height = R.h;
    const ctx = canvas.getContext('2d');
    const W = R.w, H = R.h;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = state.design.background || '#000000';
    ctx.fillRect(0, 0, W, H);
    if (state.image) drawImageCover(ctx, state.image, W, H);
    ctx.restore();

    const info = [];
    for (const L of state.design.layers) {
      if (L.type === 'text') info.push(drawTextLayer(ctx, L, W, H));
    }
    return info;
  };

  /* 저장 직전: 사용 중인 글꼴을 모두 불러올 때까지 기다린다 */
  E.ensureFonts = async function (design) {
    if (E.fontReady) await E.fontReady;
    if (!document.fonts) return;
    const jobs = [];
    for (const L of design.layers) {
      if (L.type !== 'text' || !L.content) continue;
      jobs.push(document.fonts.load(E.fontString(L, 40), L.content).catch(() => null));
    }
    await Promise.all(jobs);
    await document.fonts.ready;
  };
})(window.Eonda);
