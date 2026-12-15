import React, {
  useState,
  useRef,
  useEffect
} from "react";

import { Track } from "livekit-client";

import {
  useLocalParticipant
} from "@livekit/components-react";

export default function LiveAudio() {

  const { localParticipant } =
    useLocalParticipant();

  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [notice, setNotice] = useState("");

  const resources = useRef(null);

  async function stopAudio() {

    const current = resources.current;

    resources.current = null;

    if (current) {

      try {

        if (current.published) {
          await localParticipant.unpublishTrack(
            current.published
          );
        }

      } finally {

        current.stream?.getTracks()
          .forEach(track => track.stop());

        current.destination?.stream.getTracks()
          .forEach(track => track.stop());

        await current.context?.close()
          .catch(() => {});

      }

    }

    setEnabled(false);

  }

  useEffect(() => {

    return () => {
      stopAudio().catch(console.error);
    };

  }, [localParticipant]);

  async function startAudio() {

    if (busy || resources.current) return;

    setBusy(true);
    setNotice("");

    try {

      const stream =
        await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          },
          systemAudio: "include"
        });

      const current = { stream };

      resources.current = current;

      const audioTrack =
        stream.getAudioTracks()[0];

      if (!audioTrack) {

        throw new Error(
          "Sistem sesini paylaş seçeneğini işaretle."
        );

      }

      const AudioContextClass =
        window.AudioContext ||
        window.webkitAudioContext;

      const context = new AudioContextClass();

      current.context = context;

      await context.resume();

      const source =
        context.createMediaStreamSource(
          new MediaStream([audioTrack])
        );

      const gain = context.createGain();

      gain.gain.value = volume;

      const destination =
        context.createMediaStreamDestination();

      current.gain = gain;
      current.destination = destination;

      source.connect(gain);
      gain.connect(destination);

      const output =
        destination.stream.getAudioTracks()[0];

      const publication =
        await localParticipant.publishTrack(
          output,
          {
            name: "CAN SOCIAL PC AUDIO",
            source: Track.Source.Unknown,
            audioPreset: {
              maxBitrate: 128000
            },
            dtx: false
          }
        );

      current.published = publication.track;

      stream.getTracks().forEach(track => {

        track.addEventListener(
          "ended",
          () => {
            stopAudio().catch(console.error);
          },
          { once: true }
        );

      });

      setEnabled(true);

      setNotice(
        "Bilgisayar sesi yayına gönderiliyor."
      );

    } catch (error) {

      await stopAudio().catch(console.error);

      setNotice(
        error.message ||
        "Bilgisayar sesi alınamadı."
      );

    } finally {

      setBusy(false);

    }

  }

  function changeVolume(value) {

    setVolume(value);

    if (resources.current?.gain) {

      resources.current.gain.gain.value =
        value;

    }

  }

  return (

    <section className="cs-v8-live-card">

      <h3>CAN SOCIAL SES MİKSERİ</h3>

      <p>
        YouTube, müzik ve bilgisayar sesini
        canlı yayına aktar.
      </p>

      <button
        disabled={busy}
        onClick={
          enabled ? stopAudio : startAudio
        }
      >

        {enabled
          ? "🔴 BİLGİSAYAR SESİNİ KAPAT"
          : "🟢 BİLGİSAYAR SESİNİ AÇ"}

      </button>

      <label>

        Bilgisayar sesi: %{Math.round(volume * 100)}

        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={volume}
          onChange={event =>
            changeVolume(
              Number(event.target.value)
            )
          }
        />

      </label>

      <small>

        Durum: {enabled ? "AKTİF" : "KAPALI"}

      </small>

      {notice && <p>{notice}</p>}

    </section>

  );

}
