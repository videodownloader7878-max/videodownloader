"use client";

import { useEffect, useRef, useState } from "react";
import type { FFmpeg } from "@ffmpeg/ffmpeg";
import { Compare, Dropzone, Progress, allowStart, useObjectUrls } from "./shared";
import {
  LIMITS,
  MB,
  VIDEO_EXT,
  VIDEO_GOALS,
  baseName,
  extOf,
  fmtSize,
  type GoalId,
} from "@/lib/compressors/limits";

const AUDIO_KBPS = 96;
const MIN_VIDEO_KBPS = 100;
const CRF = { low: 32, medium: 28, high: 24 } as const;

type Out = { url: string; name: string; size: number };

function readVideoMetadata(file: File): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const objectUrl = URL.createObjectURL(file);
    let settled = false;

    const finish = (result: { duration: number; width: number; height: number }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };

    const timeout = window.setTimeout(
      () => finish({ duration: 0, width: 0, height: 0 }),
      12000
    );

    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => {
      finish({
        duration: Number.isFinite(video.duration) ? video.duration : 0,
        width: video.videoWidth || 0,
        height: video.videoHeight || 0,
      });
    };
    video.onerror = () => finish({ duration: 0, width: 0, height: 0 });
    video.src = objectUrl;
  });
}

function getTargetVideoBitrate(targetMB: number, duration: number): number {
  // Leave room for audio, MP4 container overhead and bitrate variation.
  const totalKbps = (targetMB * MB * 8 * 0.88) / duration / 1000;
  return Math.floor(totalKbps - AUDIO_KBPS);
}

export default function VideoCompressor() {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState("");
  const [noPreview, setNoPreview] = useState(false);
  const [goal, setGoal] = useState<GoalId>("whatsapp");
  const [customMB, setCustomMB] = useState(25);
  const [quality, setQuality] = useState<keyof typeof CRF>("medium");
  const [height, setHeight] = useState(0);
  const [pct, setPct] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [out, setOut] = useState<Out | null>(null);

  const ff = useRef<FFmpeg | null>(null);
  const cancelled = useRef(false);
  const urls = useObjectUrls();

  useEffect(() => {
    return () => {
      cancelled.current = true;
      try {
        ff.current?.terminate();
      } catch {
        // Ignore cleanup errors during unmount.
      }
    };
  }, []);

  function pick(files: File[]) {
    if (busy) return;

    urls.revokeAll();
    setOut(null);
    setError("");
    setNotice("");
    setPct(0);
    setFile(null);
    setSrc("");
    setNoPreview(false);

    const selected = files[0];
    if (!selected) return;

    const extension = extOf(selected.name).toLowerCase();
    if (!(selected.type.startsWith("video/") || VIDEO_EXT.includes(extension))) {
      setError("Choose a video file (MP4, MOV, WebM, MKV, AVI, etc.).");
      return;
    }
    if (selected.size === 0) {
      setError("This file is empty.");
      return;
    }
    if (selected.size > LIMITS.video) {
      setError(
        `This video is too large (${fmtSize(selected.size)}). The current browser limit is ${fmtSize(
          LIMITS.video
        )}.`
      );
      return;
    }

    setFile(selected);
    setSrc(urls.make(selected));
  }

  async function run() {
    if (!file || busy) return;

    const goalInfo = VIDEO_GOALS.find((item) => item.id === goal);
    if (!goalInfo) {
      setError("Invalid compression option. Please select an option again.");
      return;
    }

    const targetMB = goal === "custom" ? customMB : goalInfo.targetMB;
    const targetMode = goal !== "manual";

    if (goal === "custom" && (!Number.isFinite(customMB) || customMB < 1)) {
      setError("Enter a target size of at least 1 MB.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    setPct(0);
    setOut(null);
    cancelled.current = false;

    let currentStage = "starting";
    let lastLog = "";

    try {
      const gate = await allowStart("video-compressor");
      if (!gate.ok) throw new Error(gate.error);

      currentStage = "reading video information";
      const metadata = await readVideoMetadata(file);

      if (cancelled.current) throw new Error("cancelled");
      if (!metadata.duration || metadata.duration <= 0) {
        throw new Error(
          "metadata:Your browser could not read this video's duration. Try converting it to MP4 first, or use a browser-supported MP4 file."
        );
      }

      const maxHeight =
        goal === "custom" || goal === "manual" ? height : goalInfo.maxHeight;

      let bitrate: number | null = null;
      const alreadyUnderTarget = targetMode && file.size <= targetMB * MB;

      if (targetMode && !alreadyUnderTarget) {
        bitrate = getTargetVideoBitrate(targetMB, metadata.duration);
        if (bitrate < MIN_VIDEO_KBPS) {
          throw new Error(
            `target:${Math.round(metadata.duration / 60)}:${targetMB}`
          );
        }
      }

      currentStage = "loading FFmpeg";
      const [{ FFmpeg }, { fetchFile }] = await Promise.all([
        import("@ffmpeg/ffmpeg"),
        import("@ffmpeg/util"),
      ]);

      const engine = new FFmpeg();
      ff.current = engine;

      engine.on("log", ({ message }) => {
        lastLog = message;
      });
      engine.on("progress", ({ progress }) => {
        if (!cancelled.current && Number.isFinite(progress)) {
          setPct(Math.max(0, Math.min(99, Math.round(progress * 100))));
        }
      });

      // These files must exist at public/ffmpeg/ffmpeg-core.js and
      // public/ffmpeg/ffmpeg-core.wasm in the deployed application.
      await engine.load({
        coreURL: "/ffmpeg/ffmpeg-core.js",
        wasmURL: "/ffmpeg/ffmpeg-core.wasm",
      });

      if (cancelled.current) throw new Error("cancelled");

      currentStage = "reading input file";
      const extension = extOf(file.name).replace(/[^a-z0-9]/gi, "").slice(0, 5);
      const inputName = `input.${extension || "mp4"}`;
      const outputName = "compressed-output.mp4";

      // FFmpeg.wasm copies this file into its virtual filesystem. Keep the
      // configured LIMITS.video conservative to avoid exhausting browser RAM.
      await engine.writeFile(inputName, await fetchFile(file));

      if (cancelled.current) throw new Error("cancelled");

      currentStage = "compressing video";

      const filters =
        maxHeight > 0
          ? `scale='min(iw,${Math.round((maxHeight * metadata.width) / Math.max(metadata.height, 1))})':-2:force_original_aspect_ratio=decrease`
          : "scale=trunc(iw/2)*2:trunc(ih/2)*2";

      const rateOptions =
        bitrate !== null
          ? [
              "-b:v",
              `${bitrate}k`,
              "-maxrate",
              `${Math.round(bitrate * 1.15)}k`,
              "-bufsize",
              `${bitrate * 2}k`,
            ]
          : ["-crf", String(alreadyUnderTarget ? CRF.medium : CRF[quality])];

      const command = [
        "-hide_banner",
        "-y",
        "-i",
        inputName,
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-vf",
        filters,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        ...rateOptions,
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        `${AUDIO_KBPS}k`,
        "-sn",
        "-dn",
        "-map_metadata",
        "-1",
        "-movflags",
        "+faststart",
        outputName,
      ];

      const exitCode = await engine.exec(command);
      if (cancelled.current) throw new Error("cancelled");
      if (exitCode !== 0) {
        throw new Error(`ffmpeg:${lastLog || `FFmpeg exited with code ${exitCode}.`}`);
      }

      currentStage = "preparing download";
      const outputData = await engine.readFile(outputName);
      const outputBlob = new Blob([outputData as BlobPart], {
        type: "video/mp4",
      });

      if (!outputBlob.size) {
        throw new Error("empty-output:FFmpeg produced an empty output file.");
      }

      setPct(100);

      if (outputBlob.size >= file.size) {
        setNotice(
          "The output is not smaller than the original. Try Low quality, a smaller resolution, or a target-size option."
        );
      }

      setOut({
        url: urls.make(outputBlob),
        name: `${baseName(file.name)}-compressed.mp4`,
        size: outputBlob.size,
      });

      if (targetMode && outputBlob.size > targetMB * MB) {
        setNotice(
          `The result is ${fmtSize(outputBlob.size)}, which is above your ${targetMB} MB target. Try a larger target or lower resolution.`
        );
      } else if (alreadyUnderTarget) {
        setNotice(
          `Your original video was already under ${targetMB} MB. It was re-encoded at normal quality rather than forced to a smaller target.`
        );
      }
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : String(caught);

      if (cancelled.current || message === "cancelled") {
        setNotice("Compression cancelled.");
      } else if (message.startsWith("target:")) {
        const [, minutes, requestedMB] = message.split(":");
        setError(
          `This video is approximately ${minutes} minutes long. Reaching ${requestedMB} MB would require very low video quality. Choose a larger target size or trim the video first.`
        );
      } else if (message.startsWith("metadata:")) {
        setError(message.slice("metadata:".length));
      } else if (message.startsWith("ffmpeg:")) {
        setError(
          `FFmpeg could not encode this video. It may use an unsupported codec or contain damaged streams. Details: ${message.slice(
            "ffmpeg:".length
          )}`
        );
      } else if (message.startsWith("empty-output:")) {
        setError(message.slice("empty-output:".length));
      } else if (/memory|out of memory|allocation failed|abort/i.test(message + lastLog)) {
        setError(
          "Your browser ran out of memory while processing this video. Try a shorter/smaller file, close other tabs, or use a desktop computer. Large-file server processing requires a native FFmpeg backend."
        );
      } else {
        setError(
          `${message || "Compression failed."} (Stage: ${currentStage}${
            lastLog ? `; FFmpeg: ${lastLog.slice(0, 160)}` : ""
          })`
        );
      }
    } finally {
      try {
        ff.current?.terminate();
      } catch {
        // Ignore FFmpeg cleanup errors.
      }
      ff.current = null;
      setBusy(false);
    }
  }

  function cancel() {
    cancelled.current = true;
    try {
      ff.current?.terminate();
    } catch {
      // Ignore termination errors.
    }
    ff.current = null;
  }

  const goalInfo = VIDEO_GOALS.find((item) => item.id === goal)!;

  return (
    <div className="result">
      <Dropzone
        accept="video/*,.mkv"
        disabled={busy}
        title="Drag & drop a video here"
        hint={`or tap to choose · MP4, MOV, WebM, MKV · up to ${fmtSize(
          LIMITS.video
        )}`}
        label="Choose a video or drop it here"
        onFiles={pick}
      />

      {file && (
        <p className="cz-mut">
          {file.name} · {fmtSize(file.size)}
        </p>
      )}

      <div className="card">
        <h3>What do you need the video for?</h3>
        <div className="cz-seg" role="radiogroup" aria-label="Goal">
          {VIDEO_GOALS.map((item) => (
            <label key={item.id}>
              <input
                type="radio"
                name="goal"
                checked={goal === item.id}
                onChange={() => setGoal(item.id)}
                disabled={busy}
              />
              {item.label}
              <small>{item.sub}</small>
            </label>
          ))}
        </div>

        {goal === "custom" && (
          <p style={{ margin: "12px 0 0" }}>
            <label className="cz-chk">
              Target size{" "}
              <input
                className="cz-num"
                type="number"
                min={1}
                max={2000}
                value={customMB}
                onChange={(event) => setCustomMB(Number(event.target.value))}
                disabled={busy}
                aria-label="Target size in MB"
              />{" "}
              MB
            </label>
          </p>
        )}

        {goal === "manual" && (
          <div
            className="cz-seg"
            role="radiogroup"
            aria-label="Quality"
            style={{ marginTop: 12 }}
          >
            {(["low", "medium", "high"] as const).map((item) => (
              <label key={item}>
                <input
                  type="radio"
                  name="quality"
                  checked={quality === item}
                  onChange={() => setQuality(item)}
                  disabled={busy}
                />
                {item === "low"
                  ? "Low (smallest)"
                  : item === "medium"
                    ? "Medium"
                    : "High (best picture)"}
              </label>
            ))}
          </div>
        )}

        <p className="cz-mut">
          {goalInfo.targetMB || goal === "custom"
            ? "The output size is estimated from the video's duration. The final size may vary slightly."
            : "Compresses at a fixed quality. The final file size depends on the video."}
        </p>
      </div>

      {(goal === "custom" || goal === "manual") && (
        <div className="card">
          <h3>Resolution</h3>
          <select
            className="cz-sel"
            value={height}
            onChange={(event) => setHeight(Number(event.target.value))}
            disabled={busy}
            aria-label="Resolution"
          >
            <option value={0}>Keep original</option>
            <option value={1080}>1080p</option>
            <option value={720}>720p</option>
            <option value={480}>480p</option>
            <option value={360}>360p</option>
          </select>
        </div>
      )}

      <div className="cz-row">
        <button className="btn" onClick={run} disabled={!file || busy}>
          {busy ? "Compressing…" : "Compress video"}
        </button>
        {busy && (
          <button className="btn alt" onClick={cancel}>
            Cancel
          </button>
        )}
      </div>

      {busy && <Progress pct={pct} label="Compressing. Keep this tab open" />}
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="cz-note" role="status">
          {notice}
        </p>
      )}

      {(src || out) && (
        <div className="cz-pair">
          {src && (
            <figure>
              <video
                src={src}
                controls
                preload="metadata"
                onError={() => setNoPreview(true)}
              />
              {noPreview && (
                <figcaption>
                  Preview is not available for this format in your browser.
                  Compression may still work if FFmpeg supports the file.
                </figcaption>
              )}
              <figcaption>Original</figcaption>
            </figure>
          )}
          {out && (
            <figure>
              <video src={out.url} controls preload="metadata" />
              <figcaption>Compressed</figcaption>
            </figure>
          )}
        </div>
      )}

      {out && file && (
        <div className="card">
          <h3>Done</h3>
          <Compare
            orig={file.size}
            out={out.size}
            extra={
              goalInfo.targetMB && out.size <= goalInfo.targetMB * MB
                ? `fits ${goalInfo.label}`
                : undefined
            }
          />
          <p style={{ margin: "12px 0 0" }}>
            <a className="btn" href={out.url} download={out.name}>
              ⬇ Download compressed video
            </a>
          </p>
          <p className="cz-mut">
            Saved as MP4 (H.264 + AAC), compatible with most modern devices and
            players.
          </p>
        </div>
      )}

      <p className="cz-mut">
        Your video is processed in your browser and is not uploaded to our
        servers. The original file is not changed. Browser-based processing
        uses device memory, so very large videos may need a server-side native
        FFmpeg processor.
      </p>
    </div>
  );
}
