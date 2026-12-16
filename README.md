# Video Blackout MCP Server & CLI

[![Video Blackout MCP server on Glama](https://glama.ai/mcp/servers/topworld87/VideoRedactionMCP/badges/score.svg)](https://glama.ai/mcp/servers/topworld87/VideoRedactionMCP)

100% offline **Model Context Protocol (MCP)** server and headless CLI (`vb-cli`) for **[Video Blackout](https://videoredaction.io/en/mcp)** on Windows 10 / Windows 11 (x64).

Let AI agents (Claude Desktop, Cursor, VS Code, Windsurf, Antigravity, OpenClaw) permanently redact faces, license plates, static regions, and spoken audio PII into hard-coded H.264 MP4 files — **without uploading video footage to any cloud server**.

- Website & full docs: **[https://videoredaction.io/en/mcp](https://videoredaction.io/en/mcp)**
- Glama MCP directory listing: **[glama.ai/mcp/servers/topworld87/VideoRedactionMCP](https://glama.ai/mcp/servers/topworld87/VideoRedactionMCP)**
- Download Windows app (includes `vb-cli.exe`): **[videoredaction.io/en/download](https://videoredaction.io/en/download)**
- Microsoft Store (registers `vb-cli.exe` automatically): **[9NW2SG3S4L89](https://apps.microsoft.com/detail/9NW2SG3S4L89)**
- License: **GNU AGPL-3.0**

---

## Glama MCP Server Listing

View Video Blackout on the **[Glama MCP Servers Directory](https://glama.ai/mcp/servers/topworld87/VideoRedactionMCP)** to:

- Browse all 5 exposed MCP tools (`get_status`, `list_asr_models`, `inspect_video`, `redact_video`, `batch_redact_videos`) and review its quality and security score.
- Inspect and test the server schema online using the **[Glama MCP Inspector](https://glama.ai/mcp/inspector)** before installing locally.

---

## Why an Offline Video Redaction MCP?

- **Zero video upload**: Every frame, face detection (YOLO11 ONNX), license plate detection, and Whisper speech transcription runs locally on the Windows PC.
- **Permanent hard-coded output**: Mosaic, blur, or solid fill is burned into pixels and audio is rewritten into a new H.264 MP4. The original source video is never modified.
- **Spoken PII + compliance reports**: Offline Whisper + regex/checksum PII scanning detects phone numbers, emails, SSNs/IDs, Luhn credit cards, addresses, dates, plates, profanity, and custom watchlists, then exports TXT/CSV audit logs for FOIA/GDPR workflows.
- **Same local license**: Uses the desktop app's existing local license (`%LocalAppData%\VideoBlackout\license.json`). Free mode works out of the box (with watermark and 10-minute cap); Basic/Pro/Annual lift limits automatically.

---

## Quick Setup

### Option A: Direct native binary (Recommended — no Node.js required)

Install Video Blackout for Windows (Direct Installer with "Add vb-cli to PATH" enabled, or Microsoft Store). Then add to your MCP client config (`claude_desktop_config.json`, `.cursor/mcp.json`, VS Code `mcp.json`, etc.):

```json
{
  "mcpServers": {
    "video-blackout": {
      "command": "vb-cli",
      "args": ["mcp"]
    }
  }
}
```

### Option B: Explicit install path (if `vb-cli` is not on PATH)

```json
{
  "mcpServers": {
    "video-blackout": {
      "command": "C:\\Program Files\\Video Blackout\\vb-cli.exe",
      "args": ["mcp"]
    }
  }
}
```

### Option C: Local Node.js wrapper (from this repository)

```json
{
  "mcpServers": {
    "video-blackout": {
      "command": "node",
      "args": ["C:\\path\\to\\VideoRedactionMCP\\index.mjs"]
    }
  }
}
```

---

## Exposed MCP Tools

| Tool | Read-Only | Description |
| --- | --- | --- |
| `get_status` | Yes | Check version, active license plan/limits, GPU/DirectML summary, FFmpeg/Whisper readiness, and installed ASR models. |
| `list_asr_models` | Yes | List built-in and custom local Whisper `.bin` speech models. |
| `inspect_video` | Yes | Probe resolution, FPS, duration, license eligibility, and optionally preview spoken-PII hits before redacting. |
| `redact_video` | No | Permanently redact faces, license plates, static boxes, manual audio ranges, full-track audio mute/beep/voice disguise, and/or spoken PII into a new H.264 MP4 + optional TXT/CSV audit reports. |
| `batch_redact_videos` | No | Batch-redact all supported videos in a folder into an output directory (Pro/Annual license required for >1 file). |

---

## Headless CLI Usage (`vb-cli`)

Every MCP tool is also available directly from PowerShell, CMD, or CI scripts with structured `--json` output on `stdout` (progress logs go to `stderr`):

```powershell
# Check license, GPU, and installed offline Whisper models
vb-cli status --json

# Inspect a clip and preview spoken PII hits
vb-cli inspect "D:\raw\interview.mp4" --audio-pii --json

# Redact faces, plates, a static timestamp box, and spoken PII with audit reports
vb-cli redact "D:\raw\interview.mp4" -o "D:\out\interview_redacted.mp4" `
  --mode blur `
  --box 16,16,320,48 `
  --audio-pii --audio-pii-effect beep `
  --report "D:\out\interview_report.txt" `
  --report-csv "D:\out\interview_report.csv" `
  --json

# Batch-redact an entire folder (Pro/Annual)
vb-cli batch "D:\raw" -o "D:\out" --mode mosaic --reports --json
```

### Exit Codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Runtime / export error |
| `2` | Invalid arguments |
| `3` | Input file or directory not found |
| `4` | License limit exceeded (video length or multi-file batch) |
| `5` | Missing optional dependency (e.g. local Whisper ASR model not downloaded yet) |
