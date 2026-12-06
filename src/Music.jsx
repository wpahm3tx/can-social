
import React, { useState, useEffect } from "react";

export default function Music({
  db,
  admin = false,
  onSelect,
  onClose
}) {
  const [songs, setSongs] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Tümü");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [genre, setGenre] = useState("Türkçe");
  const [audio, setAudio] = useState(null);
  const [cover, setCover] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const categories = [
    "Tümü",
    "Türkçe",
    "Pop",
    "Rap",
    "Arabesk",
    "Rock",
    "Yabancı",
    "Elektronik"
  ];

  function check(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  async function signed(path) {
    if (!path) return "";

    const result = await db.storage
      .from("music-library")
      .createSignedUrl(path, 3600);

    return result.data?.signedUrl || "";
  }

  async function load() {
    try {
      const data = check(
        await db.from("social_music")
          .select("*")
          .order("created_at", {
            ascending: false
          })
      );

      const list = await Promise.all(
        data.map(async song => ({
          ...song,
          audioUrl: await signed(song.audio_path),
          coverUrl: await signed(song.cover_path)
        }))
      );

      setSongs(list);
    } catch (error) {
      setNotice(error.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function upload(file) {
    const formats = {
      "audio/mpeg": "mp3",
      "audio/mp4": "m4a",
      "audio/wav": "wav",
      "audio/ogg": "ogg",
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    };

    if (!formats[file.type]) {
      throw new Error(
        "Desteklenmeyen dosya biçimi."
      );
    }

    if (file.size > 20971520) {
      throw new Error(
        "Dosya en fazla 20 MB olabilir."
      );
    }

    const path =
      crypto.randomUUID() +
      "." + formats[file.type];

    check(await db.storage
      .from("music-library")
      .upload(path, file, {
        contentType: file.type
      }));

    return path;
  }

  async function addMusic(e) {
    e.preventDefault();

    if (!audio || busy) return;

    const form = e.currentTarget;
    const uploaded = [];
    let saved = false;

    setBusy(true);
    setNotice("");

    try {
      if (!audio.type.startsWith("audio/")) {
        throw new Error("Ses dosyası seçin.");
      }

      if (cover && !cover.type.startsWith("image/")) {
        throw new Error("Kapak resmi seçin.");
      }

      const audioPath = await upload(audio);
      uploaded.push(audioPath);

      const coverPath = cover
        ? await upload(cover)
        : null;

      if (coverPath) uploaded.push(coverPath);

      check(await db.from("social_music").insert({
        title: title.trim(),
        artist: artist.trim(),
        category: genre,
        audio_path: audioPath,
        cover_path: coverPath
      }));

      saved = true;

      setTitle("");
      setArtist("");
      setAudio(null);
      setCover(null);
      form.reset();

      setNotice("Müzik başarıyla eklendi.");

      await load();

    } catch (error) {
      if (!saved && uploaded.length) {
        await db.storage
          .from("music-library")
          .remove(uploaded);
      }

      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteMusic(song) {
    if (!confirm("Bu müzik silinsin mi?")) return;

    try {
      check(await db.from("social_music")
        .delete()
        .eq("id", song.id));

      const files = [
        song.audio_path,
        song.cover_path
      ].filter(Boolean);

      check(await db.storage
        .from("music-library")
        .remove(files));

      await load();
    } catch (error) {
      setNotice(error.message);
    }
  }

  const filtered = songs.filter(song =>
    (
      song.title + " " + song.artist
    ).toLocaleLowerCase("tr-TR")
      .includes(search.toLocaleLowerCase("tr-TR")) &&
    (
      category === "Tümü" ||
      song.category === category
    )
  );

  return (
    <section className="music-library">

      <div className="music-header">
        <h2>♫ CAN SOCIAL MUSIC</h2>

        {onClose && (
          <button onClick={onClose}>×</button>
        )}
      </div>

      {notice && (
        <p className="message">{notice}</p>
      )}

      {admin && (
        <form
          className="music-upload"
          onSubmit={addMusic}
        >
          <h3>Kütüphaneye Müzik Ekle</h3>

          <input
            placeholder="Şarkı adı"
            value={title}
            onChange={e => setTitle(e.target.value)}
            required
          />

          <input
            placeholder="Sanatçı adı"
            value={artist}
            onChange={e => setArtist(e.target.value)}
            required
          />

          <select
            value={genre}
            onChange={e => setGenre(e.target.value)}
          >
            {categories.slice(1).map(c => (
              <option key={c}>{c}</option>
            ))}
          </select>

          <label>
            Müzik Dosyası

            <input
              type="file"
              accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg"
              onChange={e =>
                setAudio(e.target.files[0] || null)
              }
              required
            />
          </label>

          <label>
            Albüm Kapağı

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={e =>
                setCover(e.target.files[0] || null)
              }
            />
          </label>

          <button disabled={busy}>
            {busy
              ? "Yükleniyor..."
              : "Müziği Yayınla"}
          </button>
        </form>
      )}

      <input
        placeholder="Şarkı veya sanatçı ara..."
        value={search}
        onChange={e => setSearch(e.target.value)}
      />

      <div className="music-categories">
        {categories.map(c => (
          <button
            key={c}
            className={
              category === c
                ? "music-active"
                : "ghost"
            }
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {!filtered.length && (
        <p>Henüz müzik bulunamadı.</p>
      )}

      {filtered.map(song => (
        <div
          className="music-song"
          key={song.id}
        >
          {song.coverUrl ? (
            <img
              src={song.coverUrl}
              alt="Albüm kapağı"
            />
          ) : (
            <div className="music-placeholder">
              ♫
            </div>
          )}

          <div className="music-info">
            <strong>{song.title}</strong>
            <small>{song.artist}</small>
            <audio
              controls
              preload="none"
              src={song.audioUrl}
            />
          </div>

          {onSelect && (
            <button
              onClick={() => onSelect(song)}
            >
              ＋
            </button>
          )}

          {admin && (
            <button
              onClick={() => deleteMusic(song)}
            >
              Sil
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
