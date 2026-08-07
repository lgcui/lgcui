# 클로드 챗봇 (Claude Chat)

Claude API를 사용한 간단한 클로드 챗봇 웹앱입니다. 스트리밍 응답과 멀티턴 대화를 지원합니다.

## 구성

- `server.js` — Node.js 서버. `@anthropic-ai/sdk`로 Claude API를 호출하고, 응답을 SSE(Server-Sent Events)로 스트리밍합니다.
- `public/index.html` — 채팅 UI. 대화 기록을 유지하며 응답을 실시간으로 렌더링합니다.

## 실행 방법

### 1. 요구 사항

- Node.js 18 이상
- Anthropic API 키 ([platform.claude.com](https://platform.claude.com)에서 발급)

### 2. 설치 및 실행

```bash
npm install
export ANTHROPIC_API_KEY="sk-ant-..."   # 발급받은 API 키
npm start
```

브라우저에서 <http://localhost:3000> 을 열면 클로드와 대화할 수 있습니다.

### 3. 환경 변수 (선택)

| 변수 | 기본값 | 설명 |
|---|---|---|
| `ANTHROPIC_API_KEY` | (필수) | Anthropic API 키 |
| `CLAUDE_MODEL` | `claude-opus-5` | 사용할 Claude 모델 ID |
| `PORT` | `3000` | 서버 포트 |

## 기능

- **스트리밍 응답** — 클로드의 답변이 생성되는 대로 실시간으로 표시됩니다.
- **멀티턴 대화** — 이전 대화 내용을 기억하고 이어서 대화할 수 있습니다.
- **프롬프트 캐싱** — 시스템 프롬프트에 캐시를 적용해 비용을 절감합니다.
- **오류 처리** — API 키 오류, 요청 제한 등 상황별 안내 메시지를 표시합니다.
