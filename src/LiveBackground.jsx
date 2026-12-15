import React, {
  useState,
  useRef
} from "react";

import {
  BackgroundProcessor
} from "@livekit/track-processors";

import { Track } from "livekit-client";

import {
  useLocalParticipant
} from "@livekit/components-react";

const LOGO =
  "/Uluyan%20Kurt%20ve%20K%C4%B1z%C4%B1l%20D%C3%BCnya%20Logo.png";

export default function LiveBackground({
  value = "default",
  onChange
}) {

  const { localParticipant } =
    useLocalParticipant();

  const [mode, setMode] = useState("normal");

  const [busy, setBusy] = useState(false);

  const [notice, setNotice] = useState("");

  const [blurRadius, setBlurRadius] =
    useState(15);

  const fileRef = useRef(null);

  async function applyEffect(type, imagePath) {

    if (busy) return;

    setBusy(true);
    setNotice("");

    try {

      const publication =
        localParticipant.getTrackPublication(
          Track.Source.Camera
        );

      const track = publication?.track;

      if (!track) {

        throw new Error(
          "Önce kameranı açmalısın."
        );

      }

      await track.stopProcessor();

      if (type === "blur") {

        const processor = BackgroundProcessor({
          mode: "background-blur",
          blurRadius
        });

        await track.setProcessor(processor);

      }

      if (type === "virtual") {

        const processor = BackgroundProcessor({
          mode: "virtual-background",
          imagePath
        });

        await track.setProcessor(processor);

      }

      setMode(type);

      setNotice(
        "Kamera efekti güncellendi."
      );

    } catch (error) {

      setMode("normal");

      setNotice(
        error.message ||
        "Arka plan efekti uygulanamadı."
      );

    } finally {

      setBusy(false);

    }

  }

  function uploadBackground(event) {

    const file = event.target.files?.[0];

    if (!file) return;

    if (
      ![
        "image/png",
        "image/jpeg",
        "image/webp"
      ].includes(file.type)
    ) {

      setNotice(
        "PNG, JPG veya WEBP yüklemelisin."
      );

      return;

    }

    if (file.size > 5 * 1024 * 1024) {

      setNotice(
        "Görsel en fazla 5 MB olabilir."
      );

      return;

    }

    const reader = new FileReader();

    reader.onload = () => {

      applyEffect(
        "virtual",
        reader.result
      );

    };

    reader.onerror = () => {

      setNotice(
        "Görsel okunamadı."
      );

    };

    reader.readAsDataURL(file);

    event.target.value = "";

  }

  return (

    <section className="cs-v8-background">

      <h3>CAN SOCIAL LIVE STUDIO</h3>

      <p>
        Kamera arka planını kişiselleştir.
      </p>

      <div className="cs-v8-background-buttons">

        <button
          disabled={busy}
          className={
            mode === "normal" ? "" : "ghost"
          }
          onClick={() => applyEffect("normal")}
        >
          Normal
        </button>

        <button
          disabled={busy}
          className={
            mode === "blur" ? "" : "ghost"
          }
          onClick={() => applyEffect("blur")}
        >
          Bulanıklaştır
        </button>

        <button
          disabled={busy}
          onClick={() =>
            applyEffect("virtual", LOGO)
          }
        >
          CAN SOCIAL
        </button>

        <button
          disabled={busy}
          onClick={() =>
            fileRef.current?.click()
          }
        >
          Özel Arka Plan
        </button>

      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={uploadBackground}
        hidden
      />

      <label>

        Bulanıklık seviyesi: {blurRadius}

        <input
          type="range"
          min="5"
          max="30"
          value={blurRadius}
          disabled={busy}
          onChange={event =>
            setBlurRadius(
              Number(event.target.value)
            )
          }
        />

      </label>

      <label>

        Yerel yayın sahnesi

        <select
          value={value}
          onChange={event =>
            onChange?.(event.target.value)
          }
        >

          <option value="default">
            Varsayılan
          </option>

          <option value="galaxy">
            Galaksi
          </option>

          <option value="neon">
            Kırmızı Neon
          </option>

          <option value="dark">
            Siyah
          </option>

        </select>

      </label>

      <small>
        Aktif efekt: {mode}
      </small>

      {busy && (
        <p>Efekt uygulanıyor...</p>
      )}

      {notice && (
        <p role="status">{notice}</p>
      )}

    </section>

  );

}
