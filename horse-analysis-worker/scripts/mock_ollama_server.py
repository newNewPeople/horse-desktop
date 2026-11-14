#!/usr/bin/env python3
"""Minimal OpenAI-compatible mock for verifying LocalChatProvider wiring."""

from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, HTTPServer


MOCK_ANALYSIS = {
    "gait_analysis": {
        "symmetry_score": 7,
        "rhythm": "基本稳定",
        "notes": "本地 mock 响应，用于接线验证",
    },
    "injury_analysis": {
        "risk_level": "低",
        "indicators": [],
        "confidence": "低",
    },
    "overall_assessment": {
        "summary": "mock overall",
        "recommendations": ["建议人工复核视频"],
    },
}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args) -> None:  # noqa: A003
        print(f"[mock-ollama] {self.command} {self.path}")

    def do_GET(self) -> None:  # noqa: N802
        if self.path in ("/", "/api/tags", "/v1/models"):
            body = json.dumps({"object": "list", "data": [{"id": "qwen2.5vl:7b"}]}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_error(404)

    def do_POST(self) -> None:  # noqa: N802
        length = int(self.headers.get("Content-Length", "0"))
        _ = self.rfile.read(length)
        if not self.path.endswith("/chat/completions"):
            self.send_error(404)
            return

        content = (
            "```json\n"
            + json.dumps(MOCK_ANALYSIS, ensure_ascii=False)
            + "\n```\n\n"
            + "## 建议\n- 这是 mock 本地模型输出，请人工确认。\n"
        )
        payload = {
            "id": "chatcmpl-mock",
            "object": "chat.completion",
            "model": "qwen2.5vl:7b",
            "choices": [
                {
                    "index": 0,
                    "message": {"role": "assistant", "content": content},
                    "finish_reason": "stop",
                }
            ],
            "usage": {
                "prompt_tokens": 10,
                "completion_tokens": 20,
                "total_tokens": 30,
            },
        }
        body = json.dumps(payload).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main() -> None:
    host, port = "127.0.0.1", 11434
    server = HTTPServer((host, port), Handler)
    print(f"Mock Ollama OpenAI API on http://{host}:{port}/v1")
    server.serve_forever()


if __name__ == "__main__":
    main()
