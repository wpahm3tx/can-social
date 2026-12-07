
import React, {
  useEffect,
  useState,
  useRef
} from "react";

import { createClient } from "@supabase/supabase-js";

import MusicLocal from "./MusicLocal.jsx";

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

function httpsUrl(value) {
  const url = new URL(value);

  if (url.protocol !== "https:") {
    throw new Error("HTTPS bağlantısı gerekli.");
  }

  return url.href;
}

async function getFile(url, maxSize) {
  const response = await fetch(
    httpsUrl(url),
    {
      credentials: "omit",
      signal: AbortSignal.timeout(60000)
    }
  );

  if (!response.ok) {
    throw new Error("Dosya alınamadı.");
  }

  const length = Number(
    response.headers.get("content-length")
  );

  if (length > maxSize) {
    throw new Error("Dosya çok büyük.");
  }

  const blob = await response.blob();

  if (blob.size > maxSize || !blob.size) {
    throw new Error("Geçersiz dosya boyutu.");
  }

  return blob;
}

async function audioDuration(blob) {
  const url = URL.createObjectURL(blob);
  const audio = new Audio();

  try {
    return await new Promise((resolve, reject) => {

      const timer = setTimeout(() => {
        reject(new Error("Müzik süresi okunamadı."));
      }, 15000);

      audio.onloadedmetadata = () => {

        clearTimeout(timer);

        const seconds = Math.floor(audio.duration);

        if (!Number.isFinite(seconds) || seconds < 1) {
          reject(new Error("Geçersiz müzik süresi."));
          return;
        }

        resolve(seconds);

      };

      audio.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Ses dosyası açılamadı."));
      };

      audio.src = url;

    });

  } finally {
    audio.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

export default function Music({ onSelect, onClose }) {

  const [admin, setAdmin] = useState(false);
  const [tab, setTab] = useState("library");
  const [catalog, setCatalog] = useState("");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [count, setCount] = useState(0);

  const running = useRef(false);

  useEffect(() => {

    async function init() {

      try {

        const role = check(
          await db.rpc("social_is_admin")
        );

        setAdmin(role === true);

        const result = await db
          .from("social_music")
          .select("id", {
            count: "exact",
            head: true
          })
          .eq("source", "catalog")
          .eq("published", true);

        setCount(result.count || 0);

        if (role === true) {

          const config = check(
            await db
              .from("social_music_config")
              .select("catalog_url")
              .eq("id", 1)
              .maybeSingle()
          );

          if (config?.catalog_url) {
            setCatalog(config.catalog_url);
          }

        }

      } catch (e) {
        setNotice(e.message);
      }

    }

    init();

  }, []);

  async function saveCatalog() {

    try {

      const url = httpsUrl(catalog.trim());

      check(await db
        .from("social_music_config")
        .update({
          catalog_url: url,
          updated_at: new Date().toISOString()
        })
        .eq("id", 1)
      );

      setNotice("Katalog bağlantısı kaydedildi.");

    } catch (e) {
      setNotice(e.message);
    }

  }

  async function importSong(song) {

    const externalId = String(song.id || "");

    if (
      !externalId ||
      !song.title ||
      !song.artist ||
      !song.audio_url
    ) {
      throw new Error("Eksik şarkı bilgileri.");
    }

    const exists = check(
      await db.from("social_music")
        .select("id")
        .eq("source", "catalog")
        .eq("external_id", externalId)
        .maybeSingle()
    );

    if (exists) return false;

    const id = crypto.randomUUID();

    const audio = await getFile(
      song.audio_url,
      20 * 1024 * 1024
    );

    if (![
      "audio/mpeg",
      "audio/mp3",
      "application/octet-stream"
    ].includes(audio.type.split(";")[0])) {
      throw new Error("MP3 formatı gerekli.");
    }

    const duration = await audioDuration(audio);

    const audioPath = "songs/" + id + ".mp3";

    let coverPath = null;

    const uploaded = [];

    try {

      check(await db.storage
        .from("music-library")
        .upload(audioPath, audio, {
          contentType: "audio/mpeg"
        })
      );

      uploaded.push(audioPath);

      if (song.cover_url) {

        const cover = await getFile(
          song.cover_url,
          5 * 1024 * 1024
        );

        const formats = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        const extension = formats[cover.type];

        if (extension) {

          coverPath =
            "covers/" + id + "." + extension;

          check(await db.storage
            .from("music-library")
            .upload(coverPath, cover, {
              contentType: cover.type
            })
          );

          uploaded.push(coverPath);

        }

      }

      check(await db
        .from("social_music")
        .insert({

          id,

          title: String(song.title).slice(0, 250),

          artist: String(song.artist).slice(0, 250),

          album: String(song.album || ""),

          category: String(song.category || "Pop"),

          language:
            song.language === "turkish"
              ? "turkish"
              : "global",

          audio_path: audioPath,

          cover_path: coverPath,

          duration,

          published: true,

          trending: song.trending === true,

          source: "catalog",

          external_id: externalId,

          release_date:
            song.release_date || null,

          imported_at:
            new Date().toISOString()

        })
      );

      return true;

    } catch (error) {

      if (uploaded.length) {

        await db.storage
          .from("music-library")
          .remove(uploaded);

      }

      throw error;

    }

  }

  async function syncCatalog(url = catalog) {

    if (!admin || running.current) return;

    if (!url.trim()) {

      setNotice(
        "Önce müzik sağlayıcısının katalog bağlantısını gir."
      );

      return;
    }

    running.current = true;

    setBusy(true);
    setProgress(0);
    setNotice("Müzik kataloğu kontrol ediliyor...");

    let added = 0;
    let skipped = 0;

    const errors = [];

    try {

      const response = await fetch(
        httpsUrl(url),
        {
          credentials: "omit",
          cache: "no-store",
          signal: AbortSignal.timeout(30000)
        }
      );

      if (!response.ok) {
        throw new Error(
          "Katalog servisi: HTTP " + response.status
        );
      }

      const data = await response.json();

      const tracks = Array.isArray(data)
        ? data
        : data.tracks;

      if (!Array.isArray(tracks)) {
        throw new Error("Geçersiz katalog biçimi.");
      }

      for (let i = 0; i < tracks.length; i++) {

        const song = tracks[i];

        try {

          const result = await importSong(song);

          if (result) {
            added++;
          } else {
            skipped++;
          }

        } catch (e) {

          errors.push(
            (song.title || "Şarkı") + ": " + e.message
          );

        }

        setProgress(
          Math.round(
            (i + 1) / tracks.length * 100
          )
        );

        setNotice(
          `${i + 1}/${tracks.length} kontrol edildi.`
        );

      }

      setCount(old => old + added);

      setVersion(old => old + 1);

      setProgress(100);

      setNotice(
        added + " yeni şarkı eklendi. " +
        skipped + " mevcut şarkı atlandı. " +
        errors.length + " hata. " +
        errors.slice(0, 5).join(" | ")
      );

    } catch (e) {

      setNotice(e.message);

    } finally {

      running.current = false;

      setBusy(false);

    }

  }

  useEffect(() => {

    if (!admin || !catalog.trim()) return;

    const timer = setInterval(() => {

      syncCatalog(catalog);

    }, 30 * 60 * 1000);

    return () => clearInterval(timer);

  }, [admin, catalog]);

  return (

    <div className="music-v51">

      {admin && (

        <section className="card">

          <div className="categories">

            <button
              className={
                tab === "library" ? "" : "ghost"
              }
              onClick={() => setTab("library")}
            >
              Müzik Kütüphanesi
            </button>

            <button
              className={
                tab === "catalog" ? "" : "ghost"
              }
              onClick={() => setTab("catalog")}
            >
              Otomatik Katalog
            </button>

          </div>

          {tab === "catalog" && (

            <>

              <h2>CAN SOCIAL MUSIC API</h2>

              <p>
                Türkçe ve global otomatik müzik aktarımı
              </p>

              <div className="stats">

                <div>
                  <b>{count}</b>
                  <p>Otomatik Eklenen Müzik</p>
                </div>

                <div>
                  <b>{busy ? "Aktif" : "Hazır"}</b>
                  <p>Aktarım Sistemi</p>
                </div>

              </div>

              <label>

                Müzik sağlayıcısı katalog bağlantısı

                <input
                  type="url"
                  value={catalog}
                  placeholder="HTTPS katalog adresi"
                  disabled={busy}
                  onChange={e =>
                    setCatalog(e.target.value)
                  }
                />

              </label>

              <div className="actions">

                <button
                  disabled={busy}
                  onClick={saveCatalog}
                >
                  Bağlantıyı Kaydet
                </button>

                <button
                  disabled={busy}
                  onClick={() => syncCatalog()}
                >
                  {busy
                    ? "Müzikler Aktarılıyor..."
                    : "Kataloğu Güncelle"}
                </button>

                {onClose && (

                  <button
                    className="ghost"
                    onClick={onClose}
                  >
                    Kapat
                  </button>

                )}

              </div>

              <progress
                value={progress}
                max={100}
                style={{
                  width: "100%",
                  accentColor: "#ff173b",
                  marginTop: 18
                }}
              />

              <p>%{progress}</p>

              {notice && (
                <p className="message">
                  {notice}
                </p>
              )}

              <small>
                Yönetici müzik ekranı açıkken
                30 dakikada bir katalog kontrol edilir.
              </small>

            </>

          )}

        </section>

      )}

      {(!admin || tab === "library") && (

        <MusicLocal
          key={version}
          onSelect={onSelect}
          onClose={onClose}
        />

      )}

    </div>

  );

}
