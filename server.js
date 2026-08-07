import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import Anthropic from "@anthropic-ai/sdk";

const PORT = process.env.PORT || 3000;
const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5";

const SYSTEM_PROMPT =
  "당신은 클로드(Claude)입니다. Anthropic이 만든 AI 어시스턴트로, " +
  "친절하고 정확하게 답변합니다. 사용자가 한국어로 질문하면 한국어로 답변하세요.";

const client = new Anthropic();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

async function serveStatic(req, res) {
  const urlPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const safePath = normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = join(process.cwd(), "public", safePath);

  try {
    const data = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[extname(filePath)] || "application/octet-stream",
    });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("요청이 너무 큽니다."));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function sendEvent(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

async function handleChat(req, res) {
  let messages;
  try {
    const body = JSON.parse(await readBody(req));
    messages = body.messages;
    if (!Array.isArray(messages) || messages.length === 0) {
      throw new Error("messages 배열이 필요합니다.");
    }
  } catch (err) {
    res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: err.message }));
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  try {
    const stream = client.messages.stream({
      model: MODEL,
      max_tokens: 64000,
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages,
    });

    stream.on("text", (delta) => sendEvent(res, { type: "text", text: delta }));

    const finalMessage = await stream.finalMessage();

    if (finalMessage.stop_reason === "refusal") {
      sendEvent(res, {
        type: "error",
        error: "안전상의 이유로 이 요청에는 답변할 수 없습니다.",
      });
    }
    sendEvent(res, { type: "done", stop_reason: finalMessage.stop_reason });
  } catch (err) {
    let message = "오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
    if (err instanceof Anthropic.AuthenticationError) {
      message = "API 키가 올바르지 않습니다. ANTHROPIC_API_KEY 환경변수를 확인하세요.";
    } else if (err instanceof Anthropic.RateLimitError) {
      message = "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
    } else if (err instanceof Anthropic.APIError) {
      message = `API 오류 (${err.status}): ${err.message}`;
    }
    sendEvent(res, { type: "error", error: message });
  } finally {
    res.end();
  }
}

const server = createServer((req, res) => {
  if (req.method === "POST" && req.url === "/api/chat") {
    handleChat(req, res);
  } else if (req.method === "GET") {
    serveStatic(req, res);
  } else {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
  }
});

server.listen(PORT, () => {
  console.log(`클로드 챗봇 실행 중: http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn(
      "⚠️  ANTHROPIC_API_KEY가 설정되지 않았습니다. API 호출 시 인증 오류가 발생할 수 있습니다."
    );
  }
});
