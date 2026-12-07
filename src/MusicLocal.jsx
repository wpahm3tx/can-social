
import React, {
  useState,
  useEffect,
  useRef
} from "react";

const PAGE_SIZE = 20;
const BUCKET = "music-library";

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

function formatTime(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  return Math.floor(n / 60) + ":" +
    String(n % 60).padStart(2, "0");
}

async function readDuration(file) {
  const url = URL.createObjectURL(file);
  const audio = new Audio();

  try {
    return await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("Müzik süresi okunamadı."));
      }, 15000);

      audio.preload = "metadata";

      audio.onloadedmetadata = () => {
        clearTimeout(timer);

        if (!Number.isFinite(audio.duration)) {
          reject(new Error("Geçersiz ses dosyası."));
          return;
        }

        resolve(Math.max(1, Math.floor(audio.duration)));
      };

      audio.onerror = () => {
        clearTimeout(timer);
        reject(new Error("MP3 dosyası açılamadı."));
      };

      audio.src = url;
    });

  } finally {
    audio.pause();
    audio.onloadedmetadata = null;
    audio.onerror = null;
    audio.removeAttribute("src");
    audio.load();
    URL.revokeObjectURL(url);
  }
}

export default function MusicLocal({
  db,
  onSelect,
  onClose
}) {

  const [songs, setSongs] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  const [admin, setAdmin] = useState(false);
  const [tab, setTab] = useState("library");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  const [selected, setSelected] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [start, setStart] = useState(0);
  const [duration, setDuration] = useState(30);
  const [editing, setEditing] = useState(null);
  const [youtube, setYoutube] = useState("");

  const [favorites, setFavorites] = useState(() => {
    try {
      const data = JSON.parse(
        localStorage.getItem("can-social-music-favorites")
        || "[]"
      );

      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  });

  const player = useRef(null);
  const requestId = useRef(0);
  const audioRequest = useRef(0);
  const uploadLock = useRef(false);
  const mounted = useRef(true);

  const maxStart = Math.max(
    0,
    Number(selected?.duration || 0) - duration
  );

  const clipLength = Math.min(
    duration,
    Number(selected?.duration || duration)
  );

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      requestId.current++;
      audioRequest.current++;
    };
  }, []);

  useEffect(() => {
    if (!db) return;

    let active = true;

    db.rpc("social_is_admin")
      .then(result => {
        if (active) {
          setAdmin(
            !result.error && result.data === true
          );
        }
      })
      .catch(() => {
        if (active) setAdmin(false);
      });

    return () => {
      active = false;
    };
  }, [db]);

  // SAYFALANMIS MUZIK LISTESI

  useEffect(() => {
    if (!db) return;

    const current = ++requestId.current;

    setLoading(true);

    const timer = setTimeout(async () => {

      try {

        let query = db
          .from("social_music")
          .select(
            "id,title,artist,album,category,language,audio_path,cover_path,duration,published,trending",
            { count: "exact" }
          );

        if (tab !== "manage" || !admin) {
          query = query.eq("published", true);
        }

        if (category === "turkish") {
          query = query.eq("language", "turkish");
        }

        if (category === "global") {
          query = query.eq("language", "global");
        }

        if (category === "trending") {
          query = query.eq("trending", true);
        }

        if (category === "favorites") {

          if (!favorites.length) {
            if (current === requestId.current) {
              setSongs([]);
              setTotal(0);
              setLoading(false);
            }
            return;
          }

          query = query.in("id", favorites);
        }

        const term = search
          .trim()
          .replace(/[,()%*_.]/g, " ")
          .slice(0, 100);

        if (term) {
          query = query.or(
            `title.ilike.%${term}%,artist.ilike.%${term}%`
          );
        }

        const result = await query
          .order("trending", { ascending: false })
          .order("title", { ascending: true })
          .order("id", { ascending: true })
          .range(
            page * PAGE_SIZE,
            page * PAGE_SIZE + PAGE_SIZE - 1
          );

        const rows = check(result);

        const prepared = await Promise.all(
          (rows || []).map(async song => {

            let coverUrl = "";

            if (song.cover_path) {
              const cover = await db.storage
                .from(BUCKET)
                .createSignedUrl(song.cover_path, 3600);

              coverUrl = cover.data?.signedUrl || "";
            }

            return {
              ...song,
              coverUrl
            };

          })
        );

        if (current !== requestId.current) return;

        setSongs(prepared);
        setTotal(result.count || 0);

      } catch (e) {

        if (current === requestId.current) {
          setNotice(e.message);
        }

      } finally {

        if (current === requestId.current) {
          setLoading(false);
        }

      }

    }, 300);

    return () => {
      clearTimeout(timer);
      requestId.current++;
    };

  }, [
    db,
    search,
    category,
    page,
    tab,
    admin,
    version,
    favorites
  ]);

  // SES BELLEGINI TEMIZLE

  function stopAudio() {

    audioRequest.current++;

    const audio = player.current;

    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }

    setAudioUrl("");
    setSelected(null);
  }

  useEffect(() => {
    if (!audioUrl) return;

    const audio = player.current;

    return () => {

      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }

    };
  }, [audioUrl]);

  // MUZIK ONIZLEME

  async function preview(song) {

    stopAudio();

    const current = ++audioRequest.current;

    setNotice("");

    try {

      const result = await db.storage
        .from(BUCKET)
        .createSignedUrl(song.audio_path, 3600);

      const data = check(result);

      if (
        !mounted.current ||
        current !== audioRequest.current
      ) return;

      setStart(0);
      setDuration(30);
      setSelected(song);
      setAudioUrl(data.signedUrl);

    } catch (e) {

      if (current === audioRequest.current) {
        setNotice(e.message);
      }

    }
  }

  function changeLength(value) {

    setDuration(value);

    const limit = Math.max(
      0,
      Number(selected?.duration || 0) - value
    );

    const newStart = Math.min(start, limit);

    setStart(newStart);

    if (player.current) {
      player.current.currentTime = newStart;
    }
  }

  async function playClip() {

    try {

      const audio = player.current;

      if (!audio) return;

      audio.currentTime = start;

      await audio.play();

    } catch (e) {

      setNotice(e.message);

    }
  }

  function selectSong() {

    if (!selected || !onSelect) return;

    const song = {
      type: "library",
      id: selected.id,
      title: selected.title,
      artist: selected.artist,
      start,
      duration: clipLength,
      cover: selected.coverUrl
    };

    stopAudio();

    onSelect(song);
  }

  // FAVORILER

  function toggleFavorite(id) {

    const next = favorites.includes(id)
      ? favorites.filter(item => item !== id)
      : [...favorites, id];

    setFavorites(next);

    try {
      localStorage.setItem(
        "can-social-music-favorites",
        JSON.stringify(next)
      );
    } catch {
      // Tarayici depolamasi kapali olabilir.
    }
  }

  // MP3 YUKLEME

  async function uploadSong(file, metadata, coverFile) {

    if (
      !file ||
      !file.name.toLowerCase().endsWith(".mp3")
    ) {
      throw new Error("Sadece MP3 dosyası yüklenebilir.");
    }

    if (file.size > 20 * 1024 * 1024) {
      throw new Error("MP3 en fazla 20 MB olabilir.");
    }

    const id = crypto.randomUUID();
    const seconds = await readDuration(file);
    const audioPath = `songs/${id}.mp3`;

    let coverPath = null;
    const uploaded = [];

    try {

      check(await db.storage
        .from(BUCKET)
        .upload(audioPath, file, {
          contentType: "audio/mpeg",
          upsert: false
        })
      );

      uploaded.push(audioPath);

      if (coverFile?.size) {

        const formats = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        const ext = formats[coverFile.type];

        if (
          !ext ||
          coverFile.size > 5 * 1024 * 1024
        ) {
          throw new Error(
            "Kapak en fazla 5 MB JPG, PNG veya WEBP olmalı."
          );
        }

        coverPath = `covers/${id}.${ext}`;

        check(await db.storage
          .from(BUCKET)
          .upload(coverPath, coverFile, {
            contentType: coverFile.type,
            upsert: false
          })
        );

        uploaded.push(coverPath);
      }

      check(await db.from("social_music").insert({
        id,
        title: metadata.title.slice(0, 250),
        artist: metadata.artist.slice(0, 250),
        album: metadata.album || "",
        category: metadata.category || "Pop",
        language: metadata.language || "turkish",
        audio_path: audioPath,
        cover_path: coverPath,
        duration: seconds,
        published: true,
        trending: metadata.trending === true
      }));

    } catch (e) {

      if (uploaded.length) {
        await db.storage
          .from(BUCKET)
          .remove(uploaded);
      }

      throw e;

    }
  }

  async function singleUpload(e) {

    e.preventDefault();

    if (!admin || uploadLock.current) return;

    const form = e.currentTarget;
    const data = new FormData(form);

    uploadLock.current = true;
    setBusy(true);
    setNotice("Müzik yükleniyor...");

    try {

      await uploadSong(
        data.get("audio"),
        {
          title: String(data.get("title") || "").trim(),
          artist: String(data.get("artist") || "").trim(),
          album: String(data.get("album") || "").trim(),
          category: data.get("category"),
          language: data.get("language"),
          trending: data.get("trending") === "on"
        },
        data.get("cover")
      );

      form.reset();

      setVersion(old => old + 1);
      setNotice("Müzik başarıyla eklendi.");

    } catch (e) {

      setNotice(e.message);

    } finally {

      uploadLock.current = false;
      setBusy(false);

    }
  }

  // TOPLU MP3 YUKLEME

  async function bulkUpload(e) {

    e.preventDefault();

    if (!admin || uploadLock.current) return;

    const form = e.currentTarget;
    const data = new FormData(form);

    const files = data.getAll("files")
      .filter(file => file.size > 0);

    if (!files.length) return;

    uploadLock.current = true;
    setBusy(true);

    let success = 0;
    const errors = [];

    try {

      for (let i = 0; i < files.length; i++) {

        if (!mounted.current) break;

        const file = files[i];

        setNotice(
          `${i + 1}/${files.length} yükleniyor: ${file.name}`
        );

        const name = file.name.replace(/\.mp3$/i, "");
        const parts = name.split(" - ");

        const artist = parts.length > 1
          ? parts.shift()
          : "Bilinmeyen Sanatçı";

        const title = parts.join(" - ") || name;

        try {

          await uploadSong(file, {
            title,
            artist,
            album: "",
            category: data.get("category"),
            language: data.get("language"),
            trending: false
          });

          success++;

        } catch (e) {

          errors.push(file.name + ": " + e.message);

        }
      }

      if (mounted.current) {

        form.reset();

        setVersion(old => old + 1);

        setNotice(
          success + " müzik eklendi. " +
          errors.length + " hata. " +
          errors.slice(0, 3).join(" | ")
        );

      }

    } finally {

      uploadLock.current = false;
      setBusy(false);

    }
  }

  // YONETICI DUZENLEME

  async function updateSong(id, values) {

    if (!admin || busy) return;

    setBusy(true);

    try {

      check(await db.from("social_music")
        .update(values)
        .eq("id", id)
        .select("id")
        .single()
      );

      setNotice("Müzik güncellendi.");
      setEditing(null);
      setVersion(old => old + 1);

      if (selected?.id === id) {
        stopAudio();
      }

    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }
  }

  async function saveEdit(e) {

    e.preventDefault();

    if (!editing) return;

    const data = new FormData(e.currentTarget);

    await updateSong(editing.id, {
      title: String(data.get("title")).trim(),
      artist: String(data.get("artist")).trim(),
      album: String(data.get("album")).trim(),
      category: data.get("category"),
      language: data.get("language")
    });
  }

  async function deleteSong(song) {

    if (!admin || busy) return;

    if (!confirm(
      song.title +
      " silinsin mi? Bu işlem geri alınamaz."
    )) return;

    setBusy(true);

    try {

      check(await db.from("social_music")
        .delete()
        .eq("id", song.id)
        .select("id")
        .single()
      );

      if (selected?.id === song.id) {
        stopAudio();
      }

      setVersion(old => old + 1);

      const paths = [
        song.audio_path,
        song.cover_path
      ].filter(Boolean);

      if (paths.length) {

        const result = await db.storage
          .from(BUCKET)
          .remove(paths);

        if (result.error) {
          throw new Error(
            "Müzik kaydı silindi fakat dosya temizlenemedi: "
            + result.error.message
          );
        }
      }

      setNotice("Müzik silindi.");

    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }
  }

  function changeTab(value) {
    stopAudio();
    setTab(value);
    setPage(0);
    setCategory("all");
    setEditing(null);
    setNotice("");
  }

  // YOUTUBE EKLEME

  function selectYoutube(e) {

    e.preventDefault();

    try {

      const url = new URL(youtube.trim());

      let id = "";

      if (url.hostname === "youtu.be") {

        id = url.pathname.split("/")[1];

      } else if (
        [
          "youtube.com",
          "www.youtube.com",
          "m.youtube.com"
        ].includes(url.hostname)
      ) {

        id = url.searchParams.get("v") ||
          url.pathname.match(
            /^\/(?:shorts|embed)\/([^/]+)/
          )?.[1];

      }

      if (!/^[A-Za-z0-9_-]{11}$/.test(id || "")) {
        throw new Error("Geçerli YouTube bağlantısı gir.");
      }

      stopAudio();

      onSelect?.({
        type: "youtube",
        videoId: id,
        title: "YouTube videosu"
      });

    } catch (e) {

      setNotice(e.message);

    }
  }

  if (!db) {
    return (
      <section className="card music-library">
        <h2>CAN SOCIAL MUSIC</h2>
        <p className="message">
          Müzik veritabanı bağlantısı eksik.
        </p>
        {onClose && (
          <button onClick={onClose}>Kapat</button>
        )}
      </section>
    );
  }

  return (

    <section className="card music-library">

      <div className="heading">

        <div>
          <span className="eyebrow">
            CAN SOFTWARE ENTERTAINMENT
          </span>

          <h2>CAN SOCIAL MUSIC</h2>

          <small>
            PREMIUM MUSIC EXPERIENCE · V6.0.1
          </small>
        </div>

        {onClose && (
          <button
            className="ghost"
            onClick={() => {
              stopAudio();
              onClose();
            }}
          >
            Kapat ×
          </button>
        )}

      </div>

      <div className="categories">

        <button
          className={tab === "library" ? "" : "ghost"}
          onClick={() => changeTab("library")}
        >
          ♫ Kütüphane
        </button>

        {onSelect && (
          <button
            className={tab === "youtube" ? "" : "ghost"}
            onClick={() => changeTab("youtube")}
          >
            YouTube
          </button>
        )}

        {admin && (
          <>
            <button
              className={tab === "upload" ? "" : "ghost"}
              onClick={() => changeTab("upload")}
            >
              + MP3 Ekle
            </button>

            <button
              className={tab === "bulk" ? "" : "ghost"}
              onClick={() => changeTab("bulk")}
            >
              Toplu Yükleme
            </button>

            <button
              className={tab === "manage" ? "" : "ghost"}
              onClick={() => changeTab("manage")}
            >
              Yönetim
            </button>
          </>
        )}

      </div>

      {notice && (
        <div className="message">{notice}</div>
      )}

      {["library", "manage"].includes(tab) && (

        <>

          <input
            value={search}
            placeholder="Şarkı veya sanatçı ara..."
            onChange={e => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />

          <div className="categories">

            {[
              ["all", "Tümü"],
              ["turkish", "🇹🇷 Türkçe"],
              ["global", "🌍 Global"],
              ["trending", "🔥 Popüler"],
              ["favorites", "♡ Favoriler"]
            ].map(([id, name]) => (

              <button
                key={id}
                className={
                  category === id ? "" : "ghost"
                }
                onClick={() => {
                  setCategory(id);
                  setPage(0);
                }}
              >
                {name}
              </button>

            ))}

          </div>

          <p className="muted">
            {total} müzik
          </p>

          {loading && (
            <p>Müzikler yükleniyor...</p>
          )}

          {!loading && !songs.length && (
            <p>Uygun müzik bulunamadı.</p>
          )}

          {songs.map(song => (

            <div className="song" key={song.id}>

              {song.coverUrl ? (
                <img
                  src={song.coverUrl}
                  alt="Albüm kapağı"
                  loading="lazy"
                />
              ) : (
                <div className="song-cover">♫</div>
              )}

              <div className="grow">

                <strong>{song.title}</strong>

                <small>{song.artist}</small>

                <small>
                  {formatTime(song.duration)}
                  {" · "}
                  {song.category || "Müzik"}
                </small>

                {!song.published && (
                  <small>Gizli müzik</small>
                )}

              </div>

              <button
                className="ghost"
                title="Favori"
                onClick={() => toggleFavorite(song.id)}
              >
                {favorites.includes(song.id) ? "♥" : "♡"}
              </button>

              <button
                className="ghost"
                onClick={() => preview(song)}
              >
                {selected?.id === song.id
                  ? "Seçildi" : "▶ Dinle"}
              </button>

              {tab === "manage" && admin && (

                <div className="actions">

                  <button
                    className="ghost"
                    onClick={() => setEditing(song)}
                  >
                    Düzenle
                  </button>

                  <button
                    className="ghost"
                    disabled={busy}
                    onClick={() => updateSong(song.id, {
                      trending: !song.trending
                    })}
                  >
                    {song.trending
                      ? "Popülerden Çıkar"
                      : "Popüler Yap"}
                  </button>

                  <button
                    className="ghost"
                    disabled={busy}
                    onClick={() => updateSong(song.id, {
                      published: !song.published
                    })}
                  >
                    {song.published ? "Gizle" : "Yayınla"}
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

          <div className="actions">

            <button
              className="ghost"
              disabled={page === 0 || loading}
              onClick={() => setPage(old => old - 1)}
            >
              ‹ Önceki
            </button>

            <small>
              Sayfa {page + 1} /
              {Math.max(1, Math.ceil(total / PAGE_SIZE))}
            </small>

            <button
              className="ghost"
              disabled={
                loading ||
                (page + 1) * PAGE_SIZE >= total
              }
              onClick={() => setPage(old => old + 1)}
            >
              Sonraki ›
            </button>

          </div>

        </>

      )}

      {selected && audioUrl && (

        <div className="card music-player">

          <div className="heading">

            <div>

              <span className="eyebrow">
                MUSIC STUDIO
              </span>

              <h3>{selected.title}</h3>
              <p>{selected.artist}</p>

            </div>

            <button
              className="ghost"
              onClick={stopAudio}
            >
              ×
            </button>

          </div>

          <audio
            key={audioUrl}
            ref={player}
            src={audioUrl}
            controls
            preload="metadata"
            onLoadedMetadata={e => {
              e.currentTarget.currentTime = start;
            }}
            onTimeUpdate={e => {
              const audio = e.currentTarget;

              if (audio.currentTime >= start + clipLength) {
                audio.pause();
                audio.currentTime = start;
              }
            }}
          />

          <div className="categories">

            {[15, 30, 60].map(seconds => (
              <button
                key={seconds}
                className={
                  duration === seconds ? "" : "ghost"
                }
                onClick={() => changeLength(seconds)}
              >
                {seconds} saniye
              </button>
            ))}

          </div>

          <label>

            Başlangıç: {formatTime(start)}

            <input
              type="range"
              min="0"
              max={maxStart}
              step="1"
              value={start}
              onChange={e => {

                const value = Number(e.target.value);

                setStart(value);

                if (player.current) {
                  player.current.currentTime = value;
                }

              }}
            />

          </label>

          <p>
            Seçilen bölüm:
            {" "}{formatTime(start)}
            {" — "}
            {formatTime(start + clipLength)}
          </p>

          <div className="actions">

            <button
              className="ghost"
              onClick={playClip}
            >
              ▶ Önizle
            </button>

            {onSelect && selected.published && (
              <button onClick={selectSong}>
                Bu Müziği Kullan
              </button>
            )}

          </div>

        </div>

      )}

      {tab === "upload" && admin && (

        <form onSubmit={singleUpload}>

          <h3>Yeni Müzik Yükle</h3>

          <label>
            Şarkı adı
            <input
              name="title"
              maxLength={250}
              required
            />
          </label>

          <label>
            Sanatçı
            <input
              name="artist"
              maxLength={250}
              required
            />
          </label>

          <label>
            Albüm
            <input name="album" />
          </label>

          <label>
            Dil
            <select name="language">
              <option value="turkish">Türkçe</option>
              <option value="global">Global</option>
            </select>
          </label>

          <label>
            Kategori
            <select name="category">
              {[
                "Pop",
                "Arabesk",
                "Rap",
                "Türkü",
                "Rock",
                "Elektronik",
                "Remix",
                "Diğer"
              ].map(item => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <label>
            MP3 dosyası
            <input
              type="file"
              name="audio"
              accept=".mp3,audio/mpeg"
              required
            />
          </label>

          <label>
            Albüm kapağı
            <input
              type="file"
              name="cover"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>

          <label className="inline">
            <input
              name="trending"
              type="checkbox"
            />
            Popüler müziklere ekle
          </label>

          <small>
            Yalnızca yayınlama hakkınız bulunan
            müzikleri yükleyiniz.
          </small>

          <button disabled={busy}>
            {busy ? "Yükleniyor..." : "Müziği Yayınla"}
          </button>

        </form>

      )}

      {tab === "bulk" && admin && (

        <form onSubmit={bulkUpload}>

          <h3>Toplu MP3 Yükleme</h3>

          <p>
            Dosyaları Sanatçı - Şarkı.mp3
            şeklinde isimlendirebilirsin.
          </p>

          <label>
            MP3 dosyaları
            <input
              name="files"
              type="file"
              accept=".mp3,audio/mpeg"
              multiple
              required
            />
          </label>

          <label>
            Dil
            <select name="language">
              <option value="turkish">Türkçe</option>
              <option value="global">Global</option>
            </select>
          </label>

          <label>
            Kategori
            <select name="category">
              {[
                "Pop",
                "Arabesk",
                "Rap",
                "Türkü",
                "Rock",
                "Elektronik",
                "Remix",
                "Diğer"
              ].map(item => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <small>
            Dosyalar RAM tasarrufu için
            sırayla yüklenecektir.
          </small>

          <button disabled={busy}>
            {busy ? "Yükleniyor..." : "Tümünü Yükle"}
          </button>

        </form>

      )}

      {editing && admin && (

        <div className="overlay">

          <section className="modal card">

            <h2>Müziği Düzenle</h2>

            <form onSubmit={saveEdit}>

              <label>
                Şarkı adı
                <input
                  name="title"
                  defaultValue={editing.title}
                  required
                />
              </label>

              <label>
                Sanatçı
                <input
                  name="artist"
                  defaultValue={editing.artist}
                  required
                />
              </label>

              <label>
                Albüm
                <input
                  name="album"
                  defaultValue={editing.album || ""}
                />
              </label>

              <label>
                Kategori
                <input
                  name="category"
                  defaultValue={editing.category || "Pop"}
                />
              </label>

              <select
                name="language"
                defaultValue={editing.language}
              >
                <option value="turkish">Türkçe</option>
                <option value="global">Global</option>
              </select>

              <button disabled={busy}>
                Değişiklikleri Kaydet
              </button>

              <button
                type="button"
                className="ghost"
                onClick={() => setEditing(null)}
              >
                İptal
              </button>

            </form>

          </section>

        </div>

      )}

      {tab === "youtube" && onSelect && (

        <form onSubmit={selectYoutube}>

          <h3>YouTube Videosu Ekle</h3>

          <input
            type="url"
            value={youtube}
            placeholder="https://www.youtube.com/watch?v=..."
            onChange={e => setYoutube(e.target.value)}
            required
          />

          <p>
            Video paylaşımda YouTube oynatıcısı
            olarak gösterilecektir.
          </p>

          <button>Videoyu Kullan</button>

        </form>

      )}

    </section>

  );
}
