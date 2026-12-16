#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VERSION = '2.1.0';
const DOWNLOAD_URL = 'https://videoredaction.io/en/download';
const STORE_URL = 'https://apps.microsoft.com/detail/9NW2SG3S4L89';

function findVbCli() {
  const candidates = [];
  if (process.env.VIDEOBLACKOUT_CLI) {
    candidates.push(process.env.VIDEOBLACKOUT_CLI);
  }

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
      candidates.push(path.join(localAppData, 'Microsoft', 'WindowsApps', 'vb-cli.exe'));
    }
    const pf = process.env.ProgramFiles || 'C:\\Program Files';
    candidates.push(path.join(pf, 'Video Blackout', 'vb-cli.exe'));
    const pfx86 = process.env['ProgramFiles(x86)'];
    if (pfx86) {
      candidates.push(path.join(pfx86, 'Video Blackout', 'vb-cli.exe'));
    }
    // Check PATH directories explicitly
    const pathEntries = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
    for (const dir of pathEntries) {
      candidates.push(path.join(dir, 'vb-cli.exe'));
    }
  }

  // Local repository build fallback
  candidates.push(path.resolve(__dirname, '..', 'bin', 'vb-cli.exe'));

  for (const candidate of candidates) {
    try {
      if (candidate && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // ignore inaccessible paths
    }
  }
  return null;
}

const TOOL_DEFINITIONS = [
  {
    name: 'get_status',
    description:
      'Return Video Blackout version, active local license plan and limits (watermark, max minutes, batch entitlement), hardware acceleration status, FFmpeg/Whisper availability, and installed offline ASR models.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'list_asr_models',
    description:
      'List built-in and custom offline Whisper speech-to-text models and whether each model is installed locally.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'inspect_video',
    description:
      'Inspect a local video file (resolution, FPS, frames, duration, license eligibility) without modifying anything. Optionally run offline Whisper speech-to-text and spoken-PII scanning to preview sensitive audio segments before redacting.',
    inputSchema: {
      type: 'object',
      required: ['input_path'],
      properties: {
        input_path: { type: 'string', description: 'Absolute path to the local video file to inspect.' },
        scan_audio_pii: {
          type: 'boolean',
          description: 'If true, transcribe audio locally with Whisper and scan for spoken PII (default false).',
        },
        asr_model: {
          type: 'string',
          description: 'Optional installed Whisper model ID (e.g. small-q5_1, base-q5_1, large-v3-turbo-q5_0).',
        },
        language: { type: 'string', description: "Whisper language code or 'auto' (default 'auto')." },
        custom_keywords: {
          type: 'string',
          description: 'Comma- or newline-separated custom sensitive words/names to flag in speech.',
        },
        detect_profanity: {
          type: 'boolean',
          description: 'Also flag profanity when scanning audio PII (default false).',
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'redact_video',
    description:
      'Permanently redact faces, license plates, static regions, manual audio intervals, full-track voice disguise/mute/beep, and/or offline AI-detected spoken PII into a new hard-coded H.264 MP4. Runs 100% locally on Windows; never modifies or uploads the original file.',
    inputSchema: {
      type: 'object',
      required: ['input_path'],
      properties: {
        input_path: { type: 'string', description: 'Absolute path to the source video file.' },
        output_path: {
          type: 'string',
          description: 'Absolute path for the redacted MP4 output. Defaults to <stem>_redacted.mp4 next to input.',
        },
        redact_faces: { type: 'boolean', description: 'Auto-detect and permanently redact faces (default true).' },
        redact_plates: {
          type: 'boolean',
          description: 'Auto-detect and permanently redact license plates (default true).',
        },
        mode: {
          type: 'string',
          enum: ['blur', 'mosaic', 'solid'],
          description: 'Redaction pixel style burned into frames.',
        },
        score_threshold: { type: 'number', description: 'Optional detector confidence threshold between 0.1 and 0.95.' },
        use_gpu: { type: 'boolean', description: 'Optional DirectML GPU toggle (true for GPU, false for CPU).' },
        static_boxes: {
          type: 'array',
          description: 'Optional fixed pixel rectangles to mask (e.g. camera timestamps, badges, screens).',
          items: {
            type: 'object',
            required: ['x', 'y', 'width', 'height'],
            properties: {
              x: { type: 'integer', description: 'Left X pixel coordinate.' },
              y: { type: 'integer', description: 'Top Y pixel coordinate.' },
              width: { type: 'integer', description: 'Box width in pixels.' },
              height: { type: 'integer', description: 'Box height in pixels.' },
              start_sec: { type: 'number', description: 'Optional start time in seconds (default 0).' },
              end_sec: { type: 'number', description: 'Optional end time in seconds (default end of video).' },
            },
          },
        },
        audio_ranges: {
          type: 'array',
          description: 'Optional explicit audio time ranges to mute, beep, or voice-disguise.',
          items: {
            type: 'object',
            required: ['start_sec', 'end_sec'],
            properties: {
              start_sec: { type: 'number', description: 'Range start in seconds.' },
              end_sec: { type: 'number', description: 'Range end in seconds.' },
              effect: { type: 'string', enum: ['mute', 'beep', 'disguise'], description: 'Audio redaction effect.' },
              reason: { type: 'string', description: 'Audit reason label.' },
            },
          },
        },
        audio_full_track: {
          type: 'string',
          enum: ['mute', 'beep', 'disguise'],
          description: 'Optional effect applied to the entire audio track.',
        },
        voice_disguise_preset: {
          type: 'string',
          enum: ['deep', 'high', 'radio', 'heavy'],
          description: "Voice disguise preset when using 'disguise' effect.",
        },
        audio_pii: {
          type: 'boolean',
          description: 'Enable offline Whisper transcription + automatic spoken-PII redaction (default false).',
        },
        audio_pii_effect: {
          type: 'string',
          enum: ['mute', 'beep', 'disguise'],
          description: 'Effect for auto-detected spoken PII intervals.',
        },
        asr_model: { type: 'string', description: 'Optional installed Whisper model ID.' },
        language: { type: 'string', description: "Whisper language code or 'auto' (default 'auto')." },
        custom_keywords: {
          type: 'string',
          description: 'Comma- or newline-separated custom words/names to redact in speech.',
        },
        detect_profanity: {
          type: 'boolean',
          description: 'Include profanity in spoken-PII redaction (default false).',
        },
        report_txt_path: {
          type: 'string',
          description: 'Optional path to write a FOIA/GDPR compliance TXT audit report.',
        },
        report_csv_path: {
          type: 'string',
          description: 'Optional path to write a CSV audio redaction interval report.',
        },
        overwrite: { type: 'boolean', description: 'Overwrite existing output_path if present (default true).' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'batch_redact_videos',
    description:
      'Batch-redact all supported videos in a local directory into an output directory using shared face, license plate, and audio/PII settings. Multi-file batches require a Pro or Annual license.',
    inputSchema: {
      type: 'object',
      required: ['input_dir', 'output_dir'],
      properties: {
        input_dir: { type: 'string', description: 'Absolute path to folder containing source videos.' },
        output_dir: { type: 'string', description: 'Absolute path to folder where redacted MP4s will be written.' },
        recursive: { type: 'boolean', description: 'Scan subdirectories recursively (default false).' },
        suffix: { type: 'string', description: "Filename suffix appended before .mp4 (default '_redacted')." },
        redact_faces: { type: 'boolean', description: 'Auto-detect and redact faces (default true).' },
        redact_plates: { type: 'boolean', description: 'Auto-detect and redact license plates (default true).' },
        mode: { type: 'string', enum: ['blur', 'mosaic', 'solid'], description: 'Redaction pixel style.' },
        score_threshold: { type: 'number', description: 'Optional detector confidence threshold (0.1..0.95).' },
        use_gpu: { type: 'boolean', description: 'Optional DirectML GPU toggle.' },
        audio_full_track: {
          type: 'string',
          enum: ['mute', 'beep', 'disguise'],
          description: 'Optional full-track audio effect.',
        },
        voice_disguise_preset: {
          type: 'string',
          enum: ['deep', 'high', 'radio', 'heavy'],
          description: 'Voice disguise preset.',
        },
        audio_pii: {
          type: 'boolean',
          description: 'Enable offline Whisper spoken-PII redaction for each video (default false).',
        },
        audio_pii_effect: {
          type: 'string',
          enum: ['mute', 'beep', 'disguise'],
          description: 'Effect for spoken PII.',
        },
        asr_model: { type: 'string', description: 'Optional installed Whisper model ID.' },
        language: { type: 'string', description: "Whisper language code or 'auto'." },
        custom_keywords: { type: 'string', description: 'Custom spoken keywords to redact.' },
        write_reports: {
          type: 'boolean',
          description: 'Also write TXT and CSV audit reports next to each output video (default false).',
        },
        overwrite: { type: 'boolean', description: 'Overwrite existing output files (default true).' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

function runFallbackServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  const send = (obj) => process.stdout.write(`${JSON.stringify(obj)}\n`);

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch (err) {
      send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${err.message}` } });
      return;
    }
    if (msg.id === undefined || msg.id === null) return;

    switch (msg.method) {
      case 'initialize':
        send({
          jsonrpc: '2.0',
          id: msg.id,
          result: {
            protocolVersion: msg.params?.protocolVersion || '2024-11-05',
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: 'video-blackout', version: VERSION },
            instructions:
              'Video Blackout runs 100% offline on Windows (x64). Install Video Blackout from https://videoredaction.io/en/download or Microsoft Store to enable vb-cli.exe.',
          },
        });
        break;
      case 'ping':
        send({ jsonrpc: '2.0', id: msg.id, result: {} });
        break;
      case 'tools/list':
        send({ jsonrpc: '2.0', id: msg.id, result: { tools: TOOL_DEFINITIONS } });
        break;
      case 'resources/list':
        send({ jsonrpc: '2.0', id: msg.id, result: { resources: [] } });
        break;
      case 'prompts/list':
        send({ jsonrpc: '2.0', id: msg.id, result: { prompts: [] } });
        break;
      case 'tools/call':
        send({
          jsonrpc: '2.0',
          id: msg.id,
          result: {
            isError: true,
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    ok: false,
                    error:
                      process.platform === 'win32'
                        ? `Video Blackout CLI (vb-cli.exe) was not found. Install Video Blackout from ${DOWNLOAD_URL} or Microsoft Store (${STORE_URL}), or set VIDEOBLACKOUT_CLI to the full path of vb-cli.exe.`
                        : `Video Blackout runs locally on Windows 10/11 (x64). Current platform is ${process.platform}. Install Video Blackout on Windows from ${DOWNLOAD_URL}.`,
                    downloadUrl: DOWNLOAD_URL,
                    microsoftStoreUrl: STORE_URL,
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
        break;
      default:
        send({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } });
    }
  });
}

const vbCli = findVbCli();
if (vbCli && process.platform === 'win32') {
  const child = spawn(vbCli, ['mcp'], {
    stdio: ['pipe', 'pipe', 'inherit'],
    windowsHide: true,
  });

  process.stdin.pipe(child.stdin);
  child.stdout.pipe(process.stdout);

  const forwardSignal = () => {
    try {
      child.kill();
    } catch {
      // ignore
    }
  };
  process.on('SIGINT', forwardSignal);
  process.on('SIGTERM', forwardSignal);

  child.on('exit', (code) => process.exit(code ?? 0));
  child.on('error', (err) => {
    process.stderr.write(`[video-blackout-mcp] Failed to spawn vb-cli.exe: ${err.message}\n`);
    process.exit(1);
  });
} else {
  runFallbackServer();
}
