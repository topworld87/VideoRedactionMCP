---
name: video-blackout-redaction
description: Permanently redact faces, license plates, static boxes, and spoken audio PII in local videos offline on Windows using Video Blackout CLI (`vb-cli`) or MCP server (`video-blackout`). Use when the user asks to blur faces, hide license plates, anonymize CCTV/bodycam/FOIA/GDPR footage, censor spoken PII (phone numbers, emails, IDs, credit cards, custom keywords), apply voice disguise, batch-redact a folder of videos, or export a compliance redaction audit report without uploading files to the cloud.
---

# Video Blackout — Offline Video Redaction Skill

Use Video Blackout (`vb-cli` or MCP server `video-blackout`) whenever a user needs permanent, zero-upload video or audio redaction on Windows.

## Safety & Compliance Rules

1. **Never overwrite the source file.** Video Blackout always writes a new H.264 MP4 so original footage remains intact for chain of custody.
2. **Check environment first.** Call `get_status` (or `vb-cli status --json`) before batch runs or spoken-PII runs to verify active license limits (`allowBatch`, `maxMinutes`, `watermark`) and whether a local Whisper ASR model is installed.
3. **High-stakes disclosure reminder.** For FOIA, GDPR DSAR, or law-enforcement evidence releases, remind the user to review the exported MP4 visually before release—detection proposes boxes, and a human operator verifies compliance.

## Available MCP Tools

- `get_status`: Check version, license tier, GPU acceleration, FFmpeg/Whisper availability, and installed ASR models.
- `list_asr_models`: List built-in and custom offline Whisper models on disk.
- `inspect_video`: Probe video resolution/FPS/duration and optionally preview spoken-PII matches without rendering video.
- `redact_video`: Permanently redact faces, license plates, static boxes, manual audio spans, full-track mute/beep/voice disguise, and/or spoken PII, with optional TXT/CSV compliance audit reports.
- `batch_redact_videos`: Batch-redact a directory of videos (Pro/Annual required for >1 file).

## Direct CLI Equivalents

```powershell
# 1. Inspect runtime, license, and installed Whisper models
vb-cli status --json

# 2. Preview video metadata and spoken PII before redacting
vb-cli inspect "D:\footage\clip.mp4" --audio-pii --json

# 3. Redact faces + license plates + spoken PII + export compliance reports
vb-cli redact "D:\footage\clip.mp4" -o "D:\release\clip_redacted.mp4" `
  --mode blur --audio-pii --audio-pii-effect beep `
  --report "D:\release\clip_report.txt" --report-csv "D:\release\clip_report.csv" --json

# 4. Batch-redact a folder (Pro/Annual)
vb-cli batch "D:\footage" -o "D:\release" --mode mosaic --reports --json
```
