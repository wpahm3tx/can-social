
import React, {
  useState,
  useEffect,
  useRef
} from "react";

import { createClient } from "@supabase/supabase-js";

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

export default function Music({ onSelect, onClose }) {

  const [songs, setSongs] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [start, setStart] = useState(0);
  const [duration, setDuration] = useState(30);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState("");
  const [youtube, setYoutube] = useState("");
  const [videoId, setVideoId] = useState("");

  const audioRef = useRef(null);

  function check(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  function stop() {

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    setPlaying(null);
  }

  async function signed(path) {

    if (!path) return null;

    const result = await db.storage
      .from("music-library")
      .createSignedUrl(path, 3600);

    return result.data?.signedUrl || null;
  }

  async function load() {

    setLoading(true);

    try {

      const account = check(
        await db.auth.getUser()
      ).user;

      setUser(account);

      const isAdmin = check(
        await db.rpc("social_is_admin")
      );

      setAdmin(isAdmin === true);

      let request = db
        .from("social_music")
        .select("*")
        .order("plays", { ascending: false })
        .order("created_at", {
          ascending: false
        });

      if (!isAdmin) {
        request = request.eq("published", true);
      }

      const rows = [];

      for (let offset = 0; ; offset += 500) {

        const page = check(
          await request.range(
            offset,
            offset + 499
          )
        );

        rows.push(...page);

        if (page.length < 500) break;
      }

      const paths = [
        ...new Set(
          rows.map(s => s.cover_path)
            .filter(Boolean)
        )
      ];

      const covers = {};

      for (let i = 0; i < paths.length; i += 100) {

        const result = await db.storage
          .from("music-library")
          .createSignedUrls(
            paths.slice(i, i + 100),
            3600
          );

        for (const item of result.data || []) {
          covers[item.path] = item.signedUrl;
        }

      }

      setSongs(rows.map(song => ({
        ...song,
        cover: covers[song.cover_path] || null
      })));

      const fav = check(
        await db
          .from("social_music_favorites")
          .select("music_id")
          .eq("user_id", account.id)
      );

      setFavorites(
        fav.map(f => f.music_id)
      );

    } catch (error) {

      setNotice(
        error.message || "Müzik yüklenemedi."
      );

    } finally {

      setLoading(false);
    }
  }

  useEffect(() => {

    load();

    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };

  }, []);

  async function play(
    song,
    offset = 0,
    length = 30
  ) {

    if (playing === song.id) {
      stop();
      return;
    }

    stop();

    try {

      const url = await signed(song.audio_path);

      if (!url) {
        throw new Error("Ses dosyası bulunamadı.");
      }

      const audio = new Audio(url);

      audioRef.current = audio;

      audio.preload = "auto";

      await new Promise((resolve,reject) => {

        audio.onloadedmetadata = resolve;

        audio.onerror = () => reject(
          new Error("Ses dosyası açılamadı.")
        );

      });

      if (audioRef.current !== audio) return;

      audio.currentTime = offset;

      audio.ontimeupdate = () => {

        if (
          audio.currentTime >= offset + length
        ) {
          if (audioRef.current === audio) stop();
        }

      };

      audio.onended = () => {
        if (audioRef.current === audio) stop();
      };

      await audio.play();

      setPlaying(song.id);

    } catch (e) {

      stop();

      setNotice(e.message);
    }
  }

  async function favorite(song) {

    try {

      if (favorites.includes(song.id)) {

        check(await db
          .from("social_music_favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("music_id", song.id)
        );

        setFavorites(old =>
          old.filter(id => id !== song.id)
        );

      } else {

        check(await db
          .from("social_music_favorites")
          .insert({
            user_id: user.id,
            music_id: song.id
          })
        );

        setFavorites(old => [
          ...old,
          song.id
        ]);

      }

    } catch (e) {
      setNotice(e.message);
    }
  }

  function choose(song) {

    stop();

    if (!song.duration || song.duration < 1) {
      setNotice("Bu şarkının süresi tanımlanmamış.");
      return;
    }

    setSelected(song);
    setStart(0);
    setDuration(
      Math.min(30,song.duration)
    );
  }

  function confirmMusic() {

    if (!selected) return;

    stop();

    onSelect?.({
      type: "library",
      id: selected.id,
      title: selected.title,
      artist: selected.artist,
      start,
      duration
    });

    setSelected(null);
  }

  async function getDuration(file) {

    const url = URL.createObjectURL(file);

    const audio = new Audio();

    try {

      return await new Promise(
        (resolve,reject) => {

          const timer = setTimeout(() => {
            reject(
              new Error("Müzik süresi okunamadı.")
            );
          }, 15000);

          audio.onloadedmetadata = () => {

            clearTimeout(timer);

            const seconds = Math.floor(
              audio.duration
            );

            if (
              !Number.isFinite(seconds) ||
              seconds < 1
            ) {
              reject(
                new Error("Geçersiz müzik süresi.")
              );
            } else {
              resolve(seconds);
            }
          };

          audio.onerror = () => {

            clearTimeout(timer);

            reject(
              new Error("MP3 okunamadı.")
            );
          };

          audio.src = url;

        }
      );

    } finally {

      audio.removeAttribute("src");

      URL.revokeObjectURL(url);
    }
  }

  async function addSong(
    file,
    metadata,
    cover = null
  ) {

    if (!file?.size) {
      throw new Error("MP3 dosyası seç.");
    }

    if (
      !file.name.toLowerCase().endsWith(".mp3")
      || file.size > 20971520
    ) {
      throw new Error(
        "En fazla 20 MB MP3 yüklenebilir."
      );
    }

    const seconds = await getDuration(file);
    const id = crypto.randomUUID();

    const audioPath = "songs/" + id + ".mp3";

    let coverPath = null;

    const uploaded = [];

    try {

      check(await db.storage
        .from("music-library")
        .upload(audioPath,file,{
          contentType: "audio/mpeg"
        })
      );

      uploaded.push(audioPath);

      if (cover?.size) {

        const extensions = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        if (
          !extensions[cover.type] ||
          cover.size > 5242880
        ) {
          throw new Error(
            "Geçersiz albüm kapağı."
          );
        }

        coverPath =
          "covers/" + id + "." +
          extensions[cover.type];

        check(await db.storage
          .from("music-library")
          .upload(coverPath,cover,{
            contentType: cover.type
          })
        );

        uploaded.push(coverPath);
      }

      check(await db
        .from("social_music")
        .insert({
          id,
          title: metadata.title,
          artist: metadata.artist,
          album: metadata.album || "",
          category: metadata.category || "Pop",
          language: metadata.language || "global",
          trending: metadata.trending || false,
          duration: seconds,
          audio_path: audioPath,
          cover_path: coverPath,
          published: true
        })
      );

    } catch (e) {

      if (uploaded.length) {

        await db.storage
          .from("music-library")
          .remove(uploaded);

      }

      throw e;
    }
  }

  async function uploadSingle(e) {

    e.preventDefault();

    const form = e.currentTarget;
    const data = new FormData(form);

    setBusy(true);
    setNotice("");

    try {

      await addSong(
        data.get("audio"),
        {
          title: data.get("title").trim(),
          artist: data.get("artist").trim(),
          album: data.get("album"),
          category: data.get("category"),
          language: data.get("language"),
          trending: data.get("trending") === "on"
        },
        data.get("cover")
      );

      form.reset();

      setNotice("Müzik yayınlandı.");

      await load();

    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);
    }
  }

  async function bulkUpload(e) {

    e.preventDefault();

    const form = e.currentTarget;
    const data = new FormData(form);

    const files = data
      .getAll("files")
      .filter(f => f.size);

    const language = data.get("language");

    let success = 0;

    const errors = [];

    setBusy(true);

    setNotice("");

    for (let i = 0; i < files.length; i++) {

      const file = files[i];

      setProgress(
        (i + 1) + " / " + files.length +
        " — " + file.name
      );

      const name = file.name.replace(
        /\.mp3$/i,""
      );

      const parts = name.split(" - ");

      const artist = parts.length > 1
        ? parts.shift()
        : "Bilinmeyen sanatçı";

      const title = parts.join(" - ");

      try {

        await addSong(file,{
          title,
          artist,
          language,
          category: "Diğer"
        });

        success++;

      } catch (e) {

        errors.push(
          file.name + ": " + e.message
        );
      }

    }

    setNotice(
      success + " şarkı eklendi. " +
      errors.join(" | ")
    );

    setProgress("");

    form.reset();

    await load();

    setBusy(false);
  }

  async function updateSong(e) {

    e.preventDefault();

    setBusy(true);

    try {

      check(await db.from("social_music")
        .update({
          title: editing.title.trim(),
          artist: editing.artist.trim(),
          album: editing.album || "",
          category: editing.category,
          language: editing.language,
          trending: editing.trending
        })
        .eq("id",editing.id)
      );

      setEditing(null);

      setNotice("Müzik güncellendi.");

      await load();

    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);
    }
  }

  async function togglePublished(song) {

    try {

      check(await db.from("social_music")
        .update({
          published: !song.published
        })
        .eq("id",song.id)
      );

      await load();

    } catch (e) {

      setNotice(e.message);
    }
  }

  async function deleteSong(song) {

    if (!confirm(
      song.title + " tamamen silinsin mi?"
    )) return;

    setBusy(true);

    try {

      check(await db.from("social_music")
        .delete()
        .eq("id",song.id)
      );

      const paths = [
        song.audio_path,
        song.cover_path
      ].filter(Boolean);

      check(await db.storage
        .from("music-library")
        .remove(paths)
      );

      setNotice("Müzik silindi.");

      await load();

    } catch (e) {

      setNotice(
        "Silme hatası: " + e.message
      );

    } finally {

      setBusy(false);
    }
  }

  function youtubeId(value) {

    try {

      const url = new URL(value);

      let id = "";

      if (url.hostname === "youtu.be") {

        id = url.pathname.split("/")[1];

      } else if ([
        "youtube.com",
        "www.youtube.com",
        "music.youtube.com",
        "m.youtube.com"
      ].includes(url.hostname)) {

        id = url.searchParams.get("v") ||
          url.pathname.match(
            /^\/(?:shorts|embed)\/([^/]+)/
          )?.[1];

      }

      return /^[A-Za-z0-9_-]{11}$/
        .test(id || "") ? id : "";

    } catch {

      return "";
    }
  }

  const filtered = songs.filter(song => {

    if (!song.published && tab !== "manage") {
      return false;
    }

    const text = [
      song.title,
      song.artist,
      song.album,
      song.category
    ].join(" ").toLocaleLowerCase("tr-TR");

    const match = text.includes(
      query.toLocaleLowerCase("tr-TR")
    );

    return match && (
      tab === "all" ||
      tab === "manage" ||
      song.language === tab ||
      (
        tab === "trending" &&
        (song.trending || song.plays > 0)
      ) ||
      (
        tab === "favorites" &&
        favorites.includes(song.id)
      )
    );
  });

  return (

    <section className="card music-library">

      <div className="heading">

        <h2>♫ CAN SOCIAL MUSIC</h2>

        {onClose && (
          <button onClick={() => {
            stop();
            onClose();
          }}>
            ×
          </button>
        )}

      </div>

      <p>
        Türkçe ve Global Müzik Kütüphanesi
      </p>

      <div className="categories">

        {[
          ["all","Senin İçin"],
          ["turkish","🇹🇷 Türkçe"],
          ["global","🌍 Global"],
          ["trending","🔥 Trendler"],
          ["favorites","♥ Favoriler"],
          ["youtube","YouTube"],
          ...(admin ? [
            ["upload","Müzik Ekle"],
            ["bulk","Toplu Aktarım"],
            ["manage","Müzik Yönetimi"]
          ] : [])
        ].map(([id,label]) => (

          <button
            key={id}
            className={
              tab === id ? "" : "ghost"
            }
            onClick={() => {

              stop();

              setTab(id);
              setQuery("");
              setSelected(null);
              setEditing(null);

            }}
          >
            {label}
          </button>

        ))}

      </div>

      {notice && (
        <p className="message">{notice}</p>
      )}

      {progress && <p>{progress}</p>}

      {!["youtube","upload","bulk"].includes(tab) && (

        <>

          <input
            value={query}
            placeholder="Şarkı veya sanatçı ara..."
            onChange={e =>
              setQuery(e.target.value)
            }
          />

          {loading && <p>Yükleniyor...</p>}

          <h3>
            {filtered.length} Müzik
          </h3>

          {filtered.map(song => (

            <div className="song" key={song.id}>

              {song.cover ? (

                <img
                  src={song.cover}
                  alt="Albüm kapağı"
                />

              ) : (

                <div className="song-cover">
                  ♫
                </div>

              )}

              <div className="grow">

                <strong>{song.title}</strong>

                <small>{song.artist}</small>

                <small>{song.album}</small>

                <small>
                  {song.plays || 0} kullanım
                </small>

              </div>

              <button
                className="ghost"
                onClick={() => play(song)}
              >
                {playing === song.id ? "■" : "▶"}
              </button>

              {tab !== "manage" && (

                <>

                  <button
                    className="ghost"
                    onClick={() => favorite(song)}
                  >
                    {favorites.includes(song.id)
                      ? "♥" : "♡"}
                  </button>

                  {onSelect && (
                    <button onClick={() => choose(song)}>
                      ＋
                    </button>
                  )}

                </>

              )}

              {admin && tab === "manage" && (

                <div className="actions">

                  <button
                    disabled={busy}
                    onClick={() => setEditing({...song})}
                  >
                    Düzenle
                  </button>

                  <button
                    disabled={busy}
                    onClick={() =>
                      togglePublished(song)
                    }
                  >
                    {song.published
                      ? "Gizle" : "Yayınla"}
                  </button>

                  <button
                    disabled={busy}
                    onClick={() => deleteSong(song)}
                  >
                    Sil
                  </button>

                </div>

              )}

            </div>

          ))}

          {!loading && !filtered.length && (

            <p>Bu bölümde henüz müzik yok.</p>

          )}

        </>

      )}

      {selected && (

        <div className="overlay">

          <div className="modal card">

            <div className="heading">

              <h2>Müziği Ayarla</h2>

              <button onClick={() => {
                stop();
                setSelected(null);
              }}>
                ×
              </button>

            </div>

            <h3>{selected.title}</h3>

            <p>{selected.artist}</p>

            <div className="categories">

              {[15,30,60].filter(n =>
                n <= selected.duration
              ).map(n => (

                <button
                  key={n}
                  className={
                    duration === n ? "" : "ghost"
                  }
                  onClick={() => {
                    stop();
                    setDuration(n);
                    setStart(0);
                  }}
                >
                  {n} saniye
                </button>

              ))}

            </div>

            <div className="music-wave">

              {Array.from({length:60},(_,i) => (

                <span
                  key={i}
                  style={{
                    height:
                      10 + Math.abs(
                        Math.sin(i * 2.1)
                      ) * 50,
                    background:
                      i / 60 * selected.duration >= start &&
                      i / 60 * selected.duration < start + duration
                        ? "#ff173b"
                        : "#555"
                  }}
                />

              ))}

            </div>

            <input
              type="range"
              min="0"
              max={Math.max(
                0,selected.duration-duration
              )}
              value={start}
              onChange={e => {
                stop();
                setStart(Number(e.target.value));
              }}
            />

            <p>
              {start} – {start + duration} saniye
            </p>

            <button
              className="ghost"
              onClick={() =>
                play(selected,start,duration)
              }
            >
              Önizle / Durdur
            </button>

            <button onClick={confirmMusic}>
              Müziği Paylaşıma Ekle
            </button>

          </div>

        </div>

      )}

      {admin && tab === "upload" && (

        <form onSubmit={uploadSingle}>

          <h3>Yeni Müzik</h3>

          <input name="title"
            placeholder="Şarkı adı" required />

          <input name="artist"
            placeholder="Sanatçı" required />

          <input name="album"
            placeholder="Albüm" />

          <select name="language">
            <option value="turkish">Türkçe</option>
            <option value="global">Global</option>
          </select>

          <select name="category">

            {[
              "Pop","Rap","Arabesk",
              "Rock","Türkü","Elektronik","Diğer"
            ].map(c => (

              <option key={c}>{c}</option>

            ))}

          </select>

          <label>MP3 dosyası</label>

          <input
            type="file"
            name="audio"
            accept=".mp3"
            required
          />

          <label>Albüm kapağı</label>

          <input
            type="file"
            name="cover"
            accept="image/jpeg,image/png,image/webp"
          />

          <label>

            Trendlerde göster

            <input
              type="checkbox"
              name="trending"
            />

          </label>

          <button disabled={busy}>
            {busy ? "Yükleniyor..." : "Müziği Yayınla"}
          </button>

        </form>

      )}

      {admin && tab === "bulk" && (

        <form onSubmit={bulkUpload}>

          <h3>Toplu Müzik Aktarımı</h3>

          <p>
            Aynı anda birden fazla MP3 seçebilirsin.
          </p>

          <p>
            Dosya isimleri Sanatçı - Şarkı.mp3
            şeklinde olmalıdır.
          </p>

          <select name="language">
            <option value="turkish">Türkçe</option>
            <option value="global">Global</option>
          </select>

          <input
            type="file"
            name="files"
            accept=".mp3"
            multiple
            required
          />

          <button disabled={busy}>
            {busy ? "Aktarılıyor..." : "Tümünü Aktar"}
          </button>

        </form>

      )}

      {editing && (

        <form className="card" onSubmit={updateSong}>

          <h3>Müzik Düzenle</h3>

          {[
            ["title","Şarkı"],
            ["artist","Sanatçı"],
            ["album","Albüm"],
            ["category","Kategori"]
          ].map(([key,label]) => (

            <label key={key}>

              {label}

              <input
                value={editing[key] || ""}
                onChange={e => setEditing(old => ({
                  ...old,
                  [key]: e.target.value
                }))}
              />

            </label>

          ))}

          <select
            value={editing.language}
            onChange={e => setEditing(old => ({
              ...old,
              language: e.target.value
            }))}
          >

            <option value="turkish">Türkçe</option>
            <option value="global">Global</option>

          </select>

          <label>

            Trendlerde göster

            <input
              type="checkbox"
              checked={editing.trending === true}
              onChange={e => setEditing(old => ({
                ...old,
                trending: e.target.checked
              }))}
            />

          </label>

          <button disabled={busy}>Kaydet</button>

          <button
            type="button"
            className="ghost"
            onClick={() => setEditing(null)}
          >
            İptal
          </button>

        </form>

      )}

      {tab === "youtube" && (

        <>

          <input
            placeholder="Şarkı veya sanatçı ara..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />

          <button onClick={() => window.open(
            "https://www.youtube.com/results?search_query=" +
            encodeURIComponent(query || "music"),
            "_blank",
            "noopener,noreferrer"
          )}>
            YouTube'da Ara
          </button>

          <input
            value={youtube}
            placeholder="YouTube bağlantısı"
            onChange={e => {
              setYoutube(e.target.value);
              setVideoId("");
            }}
          />

          <button onClick={() => {

            const id = youtubeId(youtube);

            if (id) {
              setVideoId(id);
            } else {
              setNotice("Geçersiz YouTube bağlantısı.");
            }

          }}>
            Videoyu Göster
          </button>

          {videoId && (

            <>

              <iframe
                className="youtube-player"
                src={
                  "https://www.youtube-nocookie.com/embed/" +
                  videoId
                }
                title="YouTube"
                allowFullScreen
              />

              <button onClick={() =>
                onSelect?.({
                  type: "youtube",
                  videoId,
                  title: "YouTube videosu"
                })
              }>
                Paylaşıma Ekle
              </button>

            </>

          )}

        </>

      )}

    </section>

  );
}
