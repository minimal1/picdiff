# 의견 보내기 설정

사이트의 "의견 보내기"에서 받은 글을 비공개 레포의 이슈로 등록하는 작은 코드입니다. Cloudflare Workers 무료 플랜으로 충분합니다.

```text
minimal1.github.io/picdiff → picdiff-feedback.(계정).workers.dev → minimal1/picdiff-feedback 이슈
```

## 처음 한 번 (약 10분)

### 1. 비공개 레포 만들기

[새 레포](https://github.com/new?name=picdiff-feedback&visibility=private)에서 이름을 `picdiff-feedback`으로 하고 **Private**을 고릅니다. 연락처가 들어올 수 있으니 공개로 바꾸지 마세요.

### 2. GitHub 토큰 만들기

[토큰 만들기](https://github.com/settings/personal-access-tokens/new?name=picdiff-feedback&expires_in=365&issues=write)에서 아래처럼 정하고 만듭니다.

- **Resource owner**: `minimal1`
- **Repository access**: Only select repositories → `picdiff-feedback` 하나만
- **Permissions**: Issues → Read and write
- **Expiration**: 최대 1년. 만료일을 달력에 적어 두세요

토큰은 한 번만 보입니다. 4번에서 붙여 넣을 때까지 창을 닫지 마세요. 파일이나 채팅에는 적지 않습니다.

### 3. Cloudflare에 올리기

[Cloudflare](https://dash.cloudflare.com/sign-up)에 가입한 뒤 이 폴더에서 실행합니다.

```bash
cd ~/Documents/worktree/lab/picdiff/feedback
```

```bash
npx wrangler login
```

회사 계정으로 로그인되어 있지 않은지 확인합니다. 다른 계정이 나오면 `npx wrangler logout` 뒤 다시 로그인하세요.

```bash
npx wrangler whoami
```

```bash
npx wrangler deploy
```

처음이면 `workers.dev` 주소 이름을 정하라고 묻습니다. 끝나면 `https://picdiff-feedback.(이름).workers.dev` 주소가 나옵니다.

### 4. 토큰 등록하기

실행하면 값을 묻습니다. 2번의 토큰을 붙여 넣습니다. Cloudflare에 암호화되어 저장되고 다시 볼 수 없습니다.

```bash
npx wrangler secret put GITHUB_TOKEN
```

### 5. 사이트에 주소 넣기

`site/feedback.js`의 `URL_`에 3번에서 나온 주소를 넣고 `main`에 푸시합니다. 비어 있는 동안에는 공개 사이트에 "의견 보내기"가 보이지 않습니다.

```js
const URL_='https://picdiff-feedback.(이름).workers.dev';
```

배포가 끝나면 사이트에서 의견을 하나 보내 이슈가 생기는지 확인하세요. 새 이슈 알림은 레포의 **Watch → All Activity**에서 켭니다.

## 관리

| 상황 | 할 일 |
|---|---|
| 의견이 안 들어옴 | `npx wrangler tail`을 켜고 하나 보내 봅니다. `401`은 토큰 만료, `403`·`404`는 토큰 권한이나 레포 이름 문제입니다 |
| 토큰이 만료됨 | 2번과 4번을 다시 합니다 |
| 사이트 주소가 바뀜 | `wrangler.jsonc`의 `ORIGINS`를 고치고 다시 `deploy` |
| 스팸이 많음 | `wrangler.jsonc`의 `limit`을 줄이고 다시 `deploy` |
| 잠시 멈추고 싶음 | `site/feedback.js`의 `URL_`을 비우고 푸시 |

막아 둔 것: 다른 사이트에서 보내기, 1분에 한 사람 3건(전체 20건) 초과, 자동 등록 프로그램, 너무 긴 글. 작정하고 만든 프로그램까지 모두 막지는 못합니다.

## 개발

```bash
node feedback/test.mjs
```

로컬 사이트와 함께 띄우기 (토큰이 없으면 보내기는 실패로 나옵니다):

```bash
cd feedback && npx wrangler dev --var ORIGINS:http://localhost:8770
```
