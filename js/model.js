/* 얹다 — 데이터 모델(기본값, 비율, 글꼴) */
(function (E) {
  'use strict';

  E.RATIOS = {
    '1:1': { w: 1080, h: 1080, label: '1:1 정사각' },
    '4:5': { w: 1080, h: 1350, label: '4:5 피드' },
    '9:16': { w: 1080, h: 1920, label: '9:16 스토리' }
  };

  E.FONTS = {
    Pretendard: { css: '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', label: '프리텐다드' }
  };

  E.ALIGNS = ['left', 'center', 'right'];
  E.WEIGHTS = [400, 600, 800, 900];
  E.MAX_LAYERS = 30;

  /* 레이어 목록에 보일 짧은 이름 */
  E.layerLabel = function (L) {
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

  E.createDesign = function () {
    return {
      ratio: '4:5',
      background: '#1c1c1f',
      layers: [E.createTextLayer()]
    };
  };

  /* 템플릿에 들어가는 디자인 부분만 깨끗하게 복사 */
  E.designOf = function (src) {
    return {
      ratio: src.ratio,
      background: src.background,
      layers: E.clone(src.layers)
    };
  };
})(window.Eonda);
