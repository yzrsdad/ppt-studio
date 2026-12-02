import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  LoaderCircle,
  ChevronDown,
  AudioLines,
} from "lucide-react";

async function encode(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x4000)
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x4000));
  return btoa(binary);
}
export default function VoiceInput({ host, append, onError }) {
  const [mode, setMode] = useState(""),
    [language, setLanguage] = useState("zh");
  const active = useRef(null),
    alive = useRef(true),
    browserRecognition = useRef(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      browserRecognition.current?.abort();
      const rec = active.current;
      if (rec) {
        clearTimeout(rec.timeout);
        rec.stream.getTracks().forEach((t) => t.stop());
        active.current = null;
      }
    };
  }, []);
  function listenInBrowser() {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) {
      onError("当前浏览器不提供听写，请使用 Anna 录音或手动输入。");
      return;
    }
    if (browserRecognition.current) {
      browserRecognition.current.stop();
      return;
    }
    if (mode) return;
    const recognition = new Speech();
    recognition.lang = language === "zh" ? "zh-CN" : "en-US";
    recognition.continuous = true;
    recognition.onresult = (e) => {
      const phrases = [];
      for (let i = e.resultIndex; i < e.results.length; i++)
        if (e.results[i].isFinal)
          phrases.push(e.results[i][0].transcript.trim());
      if (phrases.length && alive.current) append(phrases.join(" "));
    };
    recognition.onerror = (e) => {
      if (alive.current && e.error !== "aborted")
        onError(
          "浏览器听写失败：" + e.error + "。可改用 Anna 录音或手动输入。",
        );
    };
    recognition.onend = () => {
      browserRecognition.current = null;
      if (alive.current) setMode("");
    };
    try {
      recognition.start();
      browserRecognition.current = recognition;
      setMode("浏览器听写中");
    } catch (e) {
      onError(e.message);
    }
  }
  async function transcribe(blob, format) {
    if (!host) throw Error("请从 Anna 工作台打开后使用语音输入。");
    if (blob.size === 0) throw Error("没有录到声音，请重试。");
    if (blob.size > 10 * 1024 * 1024)
      throw Error("录音文件请控制在 10 MB 内。");
    setMode("识别中");
    try {
      const reply = await host.audio.transcribe(
        { audioBase64: await encode(blob), format, language },
        { timeoutMs: 120000 },
      );
      if (reply.error) throw Error(reply.error.message);
      const result = reply.text?.trim();
      if (!result) throw Error("没有识别到文字，请重试。");
      if (alive.current) append(result);
    } catch (error) {
      if (/AUDIO_PROVIDER_ERROR/.test(error.message))
        throw Error(
          "Anna 的语音服务暂时未能转写。可在录音选项中使用浏览器听写。",
        );
      throw error;
    } finally {
      if (alive.current) setMode("");
    }
  }
  function stop() {
    const rec = active.current;
    if (rec && rec.recorder.state === "recording") rec.recorder.stop();
  }
  async function start() {
    if (!host) throw Error("请从 Anna 工作台打开后使用语音输入。");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      throw Error("当前浏览器无法访问麦克风，可上传录音文件。");
    setMode("请求麦克风");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!alive.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    try {
      const format = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "webm"
        : "m4a";
      const recorder = new MediaRecorder(stream, {
        mimeType: format === "webm" ? "audio/webm;codecs=opus" : "audio/mp4",
      });
      const chunks = [];
      active.current = { recorder, stream, timeout: setTimeout(stop, 60000) };
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = (e) => {
        stream.getTracks().forEach((t) => t.stop());
        if (alive.current) {
          setMode("");
          onError(e.error?.message || "录音失败。");
        }
      };
      recorder.onstop = () => {
        clearTimeout(active.current?.timeout);
        active.current = null;
        stream.getTracks().forEach((t) => t.stop());
        if (alive.current)
          transcribe(
            new Blob(chunks, { type: recorder.mimeType }),
            format,
          ).catch((e) => onError(e.message));
      };
      recorder.start();
      setMode("录音中");
    } catch (error) {
      stream.getTracks().forEach((t) => t.stop());
      throw error;
    }
  }
  const label = mode === "录音中" ? "停止录音" : mode || "语音输入";
  return (
    <div className="voice-controls">
      <button
        type="button"
        className={"icon-control" + (mode === "录音中" ? " recording" : "")}
        aria-label={label}
        title={label}
        disabled={!!mode && mode !== "录音中"}
        onClick={() =>
          mode === "录音中"
            ? stop()
            : start().catch((e) => {
                setMode("");
                onError(
                  e.name === "NotAllowedError"
                    ? "麦克风未获权限，可点击上传录音。"
                    : e.message,
                );
              })
        }
      >
        {mode === "录音中" ? (
          <Square size={17} />
        ) : mode ? (
          <LoaderCircle size={18} className="working-spinner" />
        ) : (
          <Mic size={19} />
        )}
      </button>
      <details>
        <summary aria-label="录音选项" title="录音选项">
          <ChevronDown size={14} />
          <span className="sr-only">录音选项</span>
        </summary>
        <div className="voice-menu">
          <label>
            识别语言
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="zh">中文</option>
              <option value="en">English</option>
            </select>
          </label>
          <button
            type="button"
            disabled={!!mode && mode !== "浏览器听写中"}
            title="由浏览器的语音服务处理"
            onClick={listenInBrowser}
          >
            {mode === "浏览器听写中" ? "停止浏览器听写" : "浏览器听写"}
          </button>
          <label className="file-picker">
            <AudioLines size={16} /> 上传录音
            <input
              type="file"
              aria-label="上传录音"
              accept=".wav,.mp3,.webm,.m4a,.ogg,.flac"
              disabled={!!mode}
              onChange={(e) => {
                const clip = e.currentTarget.files[0];
                e.currentTarget.value = "";
                if (clip) {
                  const format = clip.name.split(".").at(-1).toLowerCase();
                  transcribe(clip, format).catch((err) => onError(err.message));
                }
              }}
            />
          </label>
        </div>
      </details>
    </div>
  );
}
