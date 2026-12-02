/* 얹다 — 데이터 모델(기본값, 비율, 글꼴, 스티커) */
(function (E) {
  'use strict';

  E.RATIOS = {
    '1:1': { w: 1080, h: 1080, label: '1:1 정사각' },
    '4:5': { w: 1080, h: 1350, label: '4:5 피드' },
    '9:16': { w: 1080, h: 1920, label: '9:16 스토리' }
  };

  /* 글꼴: 모두 SIL OFL 1.1. 필요할 때만 불러온다(js/fonts.js).
   * variable: 굵기를 바꿀 수 있는지. 아닌 글꼴은 굵기 선택을 막아 가짜 굵게(합성)를 피한다.
   * 대체 글꼴로 Pretendard를 두어, 글꼴에 없는 글자도 비슷한 모양으로 나온다. */
  const FALLBACK = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  E.FONTS = {
    'Pretendard': { label: '프리텐다드 (본문)', key: 'pretendard', file: 'fonts/PretendardVariable.woff2', weight: '45 920', variable: true, css: FALLBACK },
    'Black Han Sans': { label: '검은고딕 (굵은 제목)', key: 'blackhansans', file: 'fonts/BlackHanSans-Regular.woff2', weight: '100 900', variable: false, css: '"Black Han Sans", ' + FALLBACK },
    'Nanum Pen Script': { label: '나눔손글씨 펜 (손글씨)', key: 'nanumpen', file: 'fonts/NanumPenScript-Regular.woff2', weight: '100 900', variable: false, css: '"Nanum Pen Script", ' + FALLBACK }
  };

  E.EMOJI_CSS = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Segoe UI Symbol", sans-serif';
  E.STICKERS = ['🔥', '✨', '🎉', '❤️', '😂', '😎', '🥹', '👍', '👀', '💯', '⭐', '🌸',
    '☕', '🍀', '🎵', '📌', '💡', '🚀', '🌈', '😭', '🙏', '💥', '⚡', '🐶'];

  E.ALIGNS = ['left', 'center', 'right'];
  E.WEIGHTS = [400, 600, 800, 900];
  E.OVERLAYS = ['none', 'bottom', 'top', 'full'];
  E.MAX_LAYERS = 30;

  /* 레이어 목록에 보일 짧은 이름 */
  E.layerLabel = function (L) {
    if (L.type === 'sticker') return '스티커 ' + L.char;
    const first = (L.content || '').split('\n').find((l) => l.trim() !== '');
    if (!first) return '(빈 문구)';
    const g = E.graphemes(first.trim());
    return g.length > 16 ? g.slice(0, 16).join('') + '…' : g.join('');
  };

  E.createTextLayer = function (over) {
    return Object.assign({
      id: E.uuid(),
      type: 'text',
      content: '사진 위에 글을 얹어보세요',
      x: 0.5,
      y: 0.82,
      width: 0.86,
      fontSize: 0.07,
      fontFamily: 'Pretendard',
      fontWeight: 800,
      color: '#ffffff',
      align: 'center',
      lineHeight: 1.3,
      rotation: 0,
      stroke: { enabled: false, color: '#000000', width: 0.006 },
      shadow: { enabled: true, color: '#000000', blur: 0.012, x: 0, y: 0.003 },
      box: { enabled: false, color: '#000000', opacity: 0.55, padding: 0.022, radius: 0.012 },
      hidden: false
    }, over || {});
  };

  E.createStickerLayer = function (over) {
    return Object.assign({
      id: E.uuid(),
      type: 'sticker',
      char: '🔥',
      x: 0.82,
      y: 0.16,
      size: 0.14,
      rotation: 0,
      hidden: false
    }, over || {});
  };

  E.defaultAdjust = () => ({ brightness: 0, contrast: 0, saturation: 0, grayscale: false });
  E.defaultOverlay = () => ({ type: 'none', color: '#000000', opacity: 0.6 });

  E.createDesign = function () {
    return {
      ratio: '4:5',
      background: '#1c1c1f',
      adjust: E.defaultAdjust(),
      overlay: E.defaultOverlay(),
      layers: [E.createTextLayer()]
    };
  };

  /* 템플릿에 들어가는 디자인 부분만 깨끗하게 복사 (이미지·자르기 영역은 제외) */
  E.designOf = function (src) {
    return {
      ratio: src.ratio,
      background: src.background,
      adjust: E.clone(src.adjust || E.defaultAdjust()),
      overlay: E.clone(src.overlay || E.defaultOverlay()),
      layers: E.clone(src.layers)
    };
  };
})(window.Eonda);
