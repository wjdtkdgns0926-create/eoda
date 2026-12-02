# 얹다 (eoda)

사진 위에 글을 얹어 밈·카드·SNS 게시용 이미지를 만드는 브라우저 편집기입니다.
서버, 로그인, 외부 API 없이 브라우저 안에서만 동작합니다.

- 결과물: https://wjdtkdgns0926-create.github.io/eoda/
- 소스: https://github.com/wjdtkdgns0926-create/eoda

## 지금 되는 것 (필수 단계)

- PNG · JPEG 불러오기 (버튼 또는 끌어다 놓기)
  - 파일 앞부분(매직 바이트)으로 형식을 판별합니다. GIF·WebP·HEIC 등 지원하지 않는 파일은 이유를 표시하고 거부하며, 하던 작업은 그대로 둡니다.
- 출력 비율 3종: 1:1 (1080×1080), 4:5 (1080×1350), 9:16 (1080×1920)
- 문구의 내용 · 크기 · 색 · 위치 · 글상자 폭 · 정렬을 바꾸면 바로 미리보기에 반영됩니다.
- 자동 줄바꿈: 어절 단위로 줄을 바꾸고, 긴 단어는 글자 단위로 나눕니다. 이모지는 중간에서 잘리지 않습니다.
- PNG / JPEG 다운로드: 미리보기와 같은 캔버스를 그대로 저장합니다. 다시 인코딩하므로 원본의 위치 정보(EXIF)는 남지 않습니다.
- 템플릿 저장 · 불러오기 · 이름 변경 · 덮어쓰기 · 삭제 (브라우저 localStorage, 새로고침 후에도 유지)
- 템플릿 JSON 내보내기 / 가져오기: 파일 전체를 검사한 뒤에만 저장합니다. 구문 오류나 필수 항목 누락이 있으면 거부하고 기존 템플릿을 그대로 둡니다.

## 설계 원칙

| 원칙 | 이유 |
|---|---|
| 미리보기와 다운로드가 같은 렌더 함수·같은 출력 해상도 캔버스를 사용 | 화면과 저장 파일이 어긋나지 않게 |
| 위치·크기를 0~1 비율로 저장 | 비율을 바꿔도 레이아웃 유지 |
| 저장 전에 글꼴 로딩 완료를 기다림 | 대체 글꼴로 저장되는 문제 방지 |
| 템플릿과 레이어는 고유 ID로 식별 | 다른 템플릿이 잘못 수정·삭제되는 문제 방지 |
| 템플릿에는 이미지를 넣지 않음 | 저장 용량, JSON 크기, 개인정보 혼입 방지 |

## 로컬에서 열기

`index.html`을 더블클릭해서 브라우저로 열면 됩니다.
파일로 열 때는 브라우저가 글꼴 파일 요청을 막기 때문에, 같은 글꼴을 담은 `js/font-embed.js`를 대신 읽습니다.
글꼴 파일을 바꿨다면 `python3 tools/build_font_embed.py`로 다시 생성하세요.

## 검사용 샘플

`samples/` 폴더:

- `valid-templates.json`: 정상 템플릿 3개
- `invalid-syntax.json`: JSON 구문 오류
- `invalid-missing-field.json`: 필수 항목(`name`) 누락

## 파일 구조

```
index.html
css/style.css
js/util.js         공용 함수, 알림
js/fonts.js        글꼴 등록
js/model.js        비율, 기본 레이어
js/textLayout.js   줄바꿈
js/imageLoader.js  형식 판별, 디코딩
js/render.js       단일 렌더 함수
js/schema.js       템플릿 검증·정리
js/templates.js    템플릿 저장소
js/app.js          화면 연결
fonts/             Pretendard (SIL OFL 1.1)
```

## 라이선스

- 글꼴: [Pretendard](https://github.com/orioncactus/pretendard), SIL Open Font License 1.1 (`fonts/Pretendard-LICENSE.txt`)
