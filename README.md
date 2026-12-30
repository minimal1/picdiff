# picdiff

![폴더 등록부터 PDF 확인까지 picdiff 사용 흐름](promo/picdiff-intro.gif)

원본과 보정본을 겹쳐 비교하고, 고칠 곳에 번호와 메모를 붙여 PDF로 전달하는 웹 도구입니다.
웨딩·프로필 사진의 1차, 2차 보정본을 받았을 때 "어디가 어떻게 바뀌었는지" 확인하고 수정 요청을 한 번에 정리할 수 있습니다.

**[바로 써 보기 → minimal1.github.io/picdiff](https://minimal1.github.io/picdiff/)** (처음 접속하면 샘플 사진으로 사용법을 안내합니다)

![picdiff 화면](site/preview.jpg)

## 특징

- **사진을 업로드하지 않습니다.** 사진 처리부터 PDF 저장까지 모두 브라우저 안에서 합니다.
- **폴더나 ZIP을 그대로 넣습니다.** `_1차보정`, `-final`, `(1)`처럼 이름이 달라져도 짝을 찾습니다. 이름이 완전히 바뀐 사진은 내용을 비교해 찾습니다.
- **잘리거나 기울어진 보정본도 겹쳐집니다.** Rust로 만든 85KB WASM 모듈이 위치, 회전, 배율을 맞춥니다.
- **숫자 키로 번갈아 봅니다.** 원본부터 4차 보정까지 같은 자리에서 바꿔 보거나 나란히 볼 수 있습니다.
- **키보드만으로 확인합니다.** 사진을 넘기고 바로 수정 요청이나 OK로 표시합니다. 단축키는 버튼과 화면 아래에 적혀 있습니다.
- **PDF와 텍스트로 전달합니다.** 번호를 찍은 사진, 부분 확대, 메모가 함께 들어갑니다.
- **폰에서도 됩니다.** 밀어서 넘기고, 길게 눌러 메모하고, PDF를 바로 공유합니다.
- **이어서 할 수 있습니다.** 미리보기와 메모는 브라우저에 저장됩니다.

## 단축키

| 키 | 동작 |
|---|---|
| `←` `→` | 이전/다음 사진 |
| `1` `2` `3` … | 원본, 1차, 2차 … 크게 보기 |
| 마지막 버전 다음 숫자 | 나란히 보기 (2차까지 있으면 `4`) |
| `0` | 화면에 맞춤 |
| `Q` / `W` / `E` | 미확인 / 수정 요청 / OK |
| `Esc` | 메모 칸에서 나오기 |

메모를 쓰는 동안에는 글자가 그대로 입력됩니다. `Esc`를 누르면 단축키를 다시 쓸 수 있습니다.

## 지원 브라우저

최신 버전의 브라우저가 필요합니다. 사진이 많으면 PC를 권합니다. 폰에서는 한 번에 20장 정도까지가 적당합니다.

| 브라우저 | 버전 | 다시 열었을 때 원본 폴더 연결 |
|---|---|---|
| Chrome, Edge (권장) | 140 이상 | 지원 |
| Safari (iOS 포함) | 18.2 이상 | 폴더를 다시 선택 |
| Firefox | 133 이상 | 폴더를 다시 선택 |

JPG, PNG, WebP를 지원합니다. HEIC와 RAW는 JPG로 변환해 주세요.

## 개발

빌드 과정이 없는 정적 사이트입니다.

```bash
./dev.sh          # http://localhost:8770
./wasm/build.sh   # wasm/align.rs → site/align.wasm (Rust 필요)
```

| 파일 | 역할 |
|---|---|
| `site/app.js` | 비교 화면, 터치 동작, 메모, PDF |
| `site/files.js` | 폴더·ZIP 읽기, 파일 짝짓기 |
| `site/worker.js` | 사진 축소, WASM 호출 |
| `site/guide.js` | 샘플 사진과 따라 하기 가이드 |
| `wasm/align.rs` | 특징점, RANSAC, 미세 조정으로 위치 맞춤 |

`main`에 푸시하면 GitHub Actions가 `site/`를 GitHub Pages에 배포합니다.

<!-- 후원 주소가 정해지면 아래 주석을 풀고 주소를 바꿔 주세요.
## 커피 한 잔

도움이 되셨다면 커피 한 잔으로 응원해 주세요.

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?logo=buymeacoffee&logoColor=000)](후원_주소)
-->

## 의견과 버그 제보

[이슈](https://github.com/minimal1/picdiff/issues/new)로 남겨 주세요. 누구나 볼 수 있으니 사진이나 개인정보는 올리지 마세요.

## 만든 사람

[GitHub @minimal1](https://github.com/minimal1) · [블로그](https://minimal1.github.io/blog/projects/picdiff/)
