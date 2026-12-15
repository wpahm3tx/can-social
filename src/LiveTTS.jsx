import React, { useState, useEffect, useRef } from "react";

export default function LiveTTS({
  comments = [],
  liveId,
  isHost = false,
  getUsername
}) {
  const [enabled, setEnabled] = useState(false);
  const [voices, setVoices] = useState([]);
  const [voice, setVoice] = useState("");
  const [volume, setVolume] = useState(1);
  const [rate, setRate] = useState(1);
  const [readName, setReadName] = useState(true);
  const [notice,setNotice]=useState("");
  const utteranceRef=useRef(null);
  const timeout=useRef(null);

  const seen = useRef(new Set());
  const queue = useRef([]);
  const speaking = useRef(false);
  const generation = useRef(0);

  const supported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    "SpeechSynthesisUtterance" in window;

  useEffect(() => {
    if (!supported) return;

    const load = () => {
      setVoices(window.speechSynthesis.getVoices());
    };

    load();

    window.speechSynthesis.addEventListener(
      "voiceschanged", load
    );

    return () => {
      window.speechSynthesis.removeEventListener(
        "voiceschanged", load
      );
    };
  }, [supported]);

  function stop() {
    generation.current++;
    clearTimeout(timeout.current);
    utteranceRef.current=null;
    queue.current = [];
    speaking.current = false;

    if (supported) {
      window.speechSynthesis.cancel();
    }
  }

  useEffect(() => {
    setEnabled(false);
    seen.current.clear();
    return stop;
  }, [liveId, isHost]);

  function speakNext() {
    if (!supported || speaking.current) return;

    const item = queue.current.shift();
    if (!item) return;

    const token = generation.current;
    const utterance =
      new SpeechSynthesisUtterance(item.text);

    utterance.lang = "tr-TR";
    utterance.volume = item.volume;
    utterance.rate = item.rate;

    const selected =
      voices.find(v => v.voiceURI === item.voice) ||
      voices.find(v => v.lang.startsWith("tr"));

    if (selected) utterance.voice = selected;

    speaking.current = true;
    utteranceRef.current=utterance;

    const finish = () => {
      if (token !== generation.current || utteranceRef.current!==utterance) return;
      clearTimeout(timeout.current);
      utteranceRef.current=null;

      speaking.current = false;
      speakNext();
    };

    utterance.onend = finish;
    utterance.onerror = e => {setNotice("TTS hatası: "+e.error);finish();};
    utterance.onstart=()=>setNotice("Seslendiriliyor");
    timeout.current=setTimeout(()=>{if(utteranceRef.current===utterance){setNotice("TTS zaman aşımı"); stop();}},90000);
    window.speechSynthesis.resume();

    window.speechSynthesis.speak(utterance);
  }

  useEffect(() => {
    if (!enabled || !isHost || !supported) return;

    for (const comment of comments) {
      if (!comment.id || seen.current.has(comment.id)) {
        continue;
      }

      seen.current.add(comment.id);

      const body = String(comment.body || "")
        .replace(/https?:\/\/\S+/gi, " bağlantı ")
        .trim()
        .slice(0, 250);

      if (!body || queue.current.length >= 20) continue;

      const username =
        getUsername?.(comment.user_id) || "İzleyici";

      queue.current.push({
        text: readName
          ? `${username} diyor ki: ${body}`
          : body,
        volume,
        rate,
        voice
      });
    }

    speakNext();

  }, [
    comments, enabled, isHost,
    volume, rate, voice, readName, voices
  ]);

  function testVoice(){
    if(!supported)return;
    queue.current.push({text:"CAN SOCIAL canlı yayın ses testi.",volume,rate,voice});
    speakNext();
  }

  function toggle() {
    if (enabled) {
      stop();
      setEnabled(false);
    } else {
      seen.current = new Set(
        comments.map(c => c.id)
      );

      setEnabled(true);
      testVoice();
    }
  }

  if (!isHost) return null;

  return (
    <section className="live-tts">

      <style>{`
        .live-tts {
          padding: 16px;
          margin: 12px 0;
          border: 1px solid #ff3333;
          border-radius: 14px;
          background: #141419;
          color: white;
        }

        .live-tts h3 {
          color: #ff4444;
          margin: 0 0 12px;
        }

        .live-tts button {
          padding: 12px;
          border: 1px solid #ff4444;
          border-radius: 9px;
          background: #a90000;
          color: white;
          cursor: pointer;
          font-weight: bold;
        }

        .live-tts select {
          width: 100%;
          padding: 10px;
          background: #24242b;
          color: white;
          border: 1px solid #555;
          border-radius: 8px;
        }

        .live-tts label {
          display: block;
          margin: 12px 0;
        }

        .live-tts input[type="range"] {
          width: 100%;
          accent-color: #ff3333;
        }
      `}</style>

      <h3>🔊 CAN SOCIAL LIVE TTS</h3>

      {!supported ? (
        <p>Tarayıcınız TTS desteklemiyor.</p>
      ) : (
        <>
          <button onClick={toggle}>
            {enabled
              ? "🔴 TTS KAPAT"
              : "🟢 TTS AÇ"}
          </button>

          <button onClick={testVoice}>Sesi test et</button>
          {notice&&<p role="status">{notice}</p>}
          <p>İzleyicilere iletmek için bilgisayar sesi paylaşımında tüm sistem sesini seç.</p>
          <p>
            Durum: {enabled ? "Aktif" : "Kapalı"}
          </p>

          <label>Ses seçimi</label>

          <select
            value={voice}
            onChange={e => setVoice(e.target.value)}
          >
            <option value="">
              Varsayılan Türkçe ses
            </option>

            {voices.map(v => (
              <option
                key={v.voiceURI}
                value={v.voiceURI}
              >
                {v.name} — {v.lang}
              </option>
            ))}
          </select>

          <label>
            Ses seviyesi: %{Math.round(volume * 100)}

            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={e =>
                setVolume(Number(e.target.value))
              }
            />
          </label>

          <label>
            Okuma hızı: {rate}x

            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={rate}
              onChange={e =>
                setRate(Number(e.target.value))
              }
            />
          </label>

          <label>
            <input
              type="checkbox"
              checked={readName}
              onChange={e =>
                setReadName(e.target.checked)
              }
            />

            {" "}Kullanıcı adını da oku
          </label>

          <button onClick={stop}>
            ⏹ SESİ DURDUR
          </button>
        </>
      )}
    </section>
  );
}
