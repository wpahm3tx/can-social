
import React, {
  useState,
  useEffect,
  useRef
} from "react";

const BUCKET = "music-library";
const PAGE_SIZE = 20;

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

function time(value) {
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
          reject(new Error("Geçersiz MP3 dosyası."));
          return;
        }

        resolve(Math.max(1, Math.floor(audio.duration)));
      };

      audio.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Ses dosyası açılamadı."));
      };

      audio.src = url;
    });
  } finally {
    audio.pause();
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
  const [tab, setTab] = useState("library");
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [version, setVersion] = useState(0);

  const [selected, setSelected] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [start, setStart] = useState(0);
  const [duration, setDuration] = useState(30);
  const [actualDuration, setActualDuration] = useState(0);
  const [audioLoading, setAudioLoading] = useState(false);
  const [playing, setPlaying] = useState(false);

  const [editing, setEditing] = useState(null);
  const [youtube, setYoutube] = useState("");

  const [favorites, setFavorites] = useState(() => {
    try {
      const rows = JSON.parse(
        localStorage.getItem(
          "can-social-music-favorites"
        ) || "[]"
      );
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  });

  const player = useRef(null);
  const audioRequest = useRef(0);
  const mounted = useRef(true);
  const uploadLock = useRef(false);

  const songLength = Math.max(
    1,
    actualDuration ||
    Number(selected?.duration) ||
    30
  );

  const clipLength = Math.min(
    duration,
    songLength
  );

  const maxStart = Math.max(
    0,
    songLength - clipLength
  );

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      audioRequest.current++;

      if (player.current) {
        player.current.pause();
      }
    };
  }, []);

  // ADMIN KONTROLU

  useEffect(() => {
    let active = true;

    db.rpc("social_is_admin")
      .then(result => {
        if (active) {
          setAdmin(
            !result.error &&
            result.data === true
          );
        }
      });

    return () => {
      active = false;
    };
  }, [db]);

  // MUZIK KUTUPHANESI

  useEffect(() => {
    let active = true;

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
            if (active) {
              setSongs([]);
              setTotal(0);
              setLoading(false);
            }
            return;
          }

          query = query.in("id", favorites);
        }

        const term = search.trim()
          .replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ\s-]/g, " ")
          .slice(0, 100);

        if (term) {
          query = query.or(
            `title.ilike.%${term}%,artist.ilike.%${term}%`
          );
        }

        const result = await query
          .order("trending", {
            ascending: false
          })
          .order("title")
          .order("id")
          .range(
            page * PAGE_SIZE,
            page * PAGE_SIZE + PAGE_SIZE - 1
          );

        const rows = check(result) || [];

        const prepared = await Promise.all(
          rows.map(async song => {
            let coverUrl = "";

            if (song.cover_path) {
              const cover = await db.storage
                .from(BUCKET)
                .createSignedUrl(
                  song.cover_path,
                  3600
                );

              coverUrl =
                cover.data?.signedUrl || "";
            }

            return {
              ...song,
              coverUrl
            };
          })
        );

        if (active) {
          setSongs(prepared);
          setTotal(result.count || 0);
        }

      } catch (e) {
        if (active) {
          setSongs([]);
          setNotice(e.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };

  }, [
    db,
    search,
    category,
    page,
    tab,
    admin,
    favorites,
    version
  ]);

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
    setPlaying(false);
    setAudioLoading(false);
  }

  // DINLE BUTONU

  async function preview(song) {
    stopAudio();

    const request = ++audioRequest.current;

    setSelected(song);
    setStart(0);
    setDuration(
      Math.min(30, Number(song.duration) || 30)
    );
    setActualDuration(0);
    setAudioLoading(true);
    setNotice("");

    try {
      if (!song.audio_path) {
        throw new Error(
          "Bu müziğin ses dosyası bulunamadı."
        );
      }

      const result = await db.storage
        .from(BUCKET)
        .createSignedUrl(
          song.audio_path,
          3600
        );

      const data = check(result);

      if (!data?.signedUrl) {
        throw new Error(
          "Müzik bağlantısı oluşturulamadı."
        );
      }

      if (
        !mounted.current ||
        request !== audioRequest.current
      ) return;

      setAudioUrl(data.signedUrl);

    } catch (e) {
      if (
        mounted.current &&
        request === audioRequest.current
      ) {
        setNotice(
          "Müzik açılamadı: " + e.message
        );
      }
    } finally {
      if (
        mounted.current &&
        request === audioRequest.current
      ) {
        setAudioLoading(false);
      }
    }
  }

  // URL HAZIR OLUNCA OYNAT

  useEffect(() => {
    if (!audioUrl || !player.current) return;

    const audio = player.current;
    let active = true;

    audio.play().catch(error => {
      if (active) {
        setNotice(
          error.name === "NotAllowedError"
            ? "Sesi başlatmak için oynat düğmesine bas."
            : "Ses oynatılamadı: " + error.message
        );
      }
    });

    return () => {
      active = false;
      audio.pause();
    };

  }, [audioUrl]);

  async function playClip() {
    const audio = player.current;

    if (!audio || !audioUrl) return;

    try {
      setNotice("");
      audio.currentTime = start;
      await audio.play();
    } catch (e) {
      setNotice(e.message);
    }
  }

  function changeStart(value) {
    const n = Math.min(
      maxStart,
      Math.max(0, Number(value))
    );

    setStart(n);

    if (
      player.current &&
      player.current.readyState > 0
    ) {
      player.current.currentTime = n;
    }
  }

  function changeDuration(value) {
    const n = Math.min(
      songLength,
      Math.max(1, Number(value))
    );

    setDuration(n);

    const nextStart = Math.min(
      start,
      Math.max(0, songLength - n)
    );

    setStart(nextStart);

    if (
      player.current &&
      player.current.readyState > 0
    ) {
      player.current.currentTime = nextStart;
    }
  }

  // DOGRUDAN MUZIK EKLE

  function addSong(song, custom = false) {
    if (!onSelect) return;

    if (!song.audio_path) {
      setNotice("Müzik dosyası bulunamadı.");
      return;
    }

    const length = Math.max(
      1,
      Number(song.duration) || 30
    );

    const payload = {
      type: "library",
      id: song.id,
      title: song.title,
      artist: song.artist,
      cover: song.coverUrl || "",
      start: custom ? start : 0,
      duration: custom
        ? clipLength
        : Math.min(30, length)
    };

    stopAudio();

    onSelect(payload);
  }

  // FAVORILER

  function favorite(id) {
    const next = favorites.includes(id)
      ? favorites.filter(x => x !== id)
      : [...favorites, id];

    setFavorites(next);
    setPage(0);

    try {
      localStorage.setItem(
        "can-social-music-favorites",
        JSON.stringify(next)
      );
    } catch {}
  }

  // MP3 YUKLEME

  async function uploadSong(file, metadata, cover) {
    if (
      !file ||
      !file.name.toLowerCase().endsWith(".mp3")
    ) {
      throw new Error("Sadece MP3 yüklenebilir.");
    }

    if (file.size > 20 * 1024 * 1024) {
      throw new Error("MP3 en fazla 20 MB olabilir.");
    }

    const id = crypto.randomUUID();
    const seconds = await readDuration(file);
    const audioPath = `songs/${id}.mp3`;

    const uploaded = [];

    let coverPath = null;

    try {
      check(
        await db.storage
          .from(BUCKET)
          .upload(audioPath, file, {
            contentType: "audio/mpeg",
            upsert: false
          })
      );

      uploaded.push(audioPath);

      if (cover?.size) {
        const formats = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        if (
          !formats[cover.type] ||
          cover.size > 5242880
        ) {
          throw new Error(
            "Geçersiz albüm kapağı."
          );
        }

        coverPath =
          `covers/${id}.${formats[cover.type]}`;

        check(
          await db.storage
            .from(BUCKET)
            .upload(coverPath, cover, {
              contentType: cover.type
            })
        );

        uploaded.push(coverPath);
      }

      check(
        await db.from("social_music")
          .insert({
            id,
            title: metadata.title,
            artist: metadata.artist,
            album: metadata.album || "",
            category: metadata.category || "pop",
            language: metadata.language || "turkish",
            audio_path: audioPath,
            cover_path: coverPath,
            duration: seconds,
            published: true,
            trending: Boolean(metadata.trending)
          })
      );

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
    setNotice("");

    try {
      await uploadSong(
        data.get("audio"),
        {
          title: String(data.get("title")).trim(),
          artist: String(data.get("artist")).trim(),
          album: String(data.get("album") || ""),
          category: data.get("category"),
          language: data.get("language"),
          trending: data.get("trending") === "on"
        },
        data.get("cover")
      );

      form.reset();
      setVersion(v => v + 1);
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
      .filter(file => file.size);

    if (!files.length) return;

    uploadLock.current = true;
    setBusy(true);

    let success = 0;
    const errors = [];

    try {
      for (const file of files) {
        setNotice(
          `${success + errors.length + 1}/${files.length}: ${file.name}`
        );

        const name = file.name.replace(/\.mp3$/i, "");
        const parts = name.split(" - ");

        try {
          await uploadSong(
            file,
            {
              artist: parts.length > 1
                ? parts.shift().trim()
                : "Bilinmeyen Sanatçı",
              title: parts.join(" - ").trim() || name,
              album: "",
              category: data.get("category"),
              language: data.get("language")
            },
            null
          );

          success++;

        } catch (e) {
          errors.push(
            file.name + ": " + e.message
          );
        }
      }

      form.reset();
      setVersion(v => v + 1);

      setNotice(
        `${success} müzik eklendi. ` +
        (errors.length
          ? `${errors.length} hata: ${errors.join(" | ")}`
          : "İşlem tamamlandı.")
      );

    } finally {
      uploadLock.current = false;
      setBusy(false);
    }
  }

  // MUZIK YONETIMI

  async function updateSong(e) {
    e.preventDefault();

    if (!admin || !editing || busy) return;

    setBusy(true);

    try {
      check(
        await db.from("social_music")
          .update({
            title: editing.title.trim(),
            artist: editing.artist.trim(),
            album: editing.album || "",
            category: editing.category,
            language: editing.language,
            published: editing.published,
            trending: editing.trending
          })
          .eq("id", editing.id)
      );

      setEditing(null);
      setVersion(v => v + 1);
      setNotice("Müzik güncellendi.");

    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function unpublish(song) {
    if (!admin || busy) return;

    if (!window.confirm(
      "Bu müzik yayından kaldırılsın mı?"
    )) return;

    try {
      check(
        await db.from("social_music")
          .update({ published: false })
          .eq("id", song.id)
      );

      if (selected?.id === song.id) {
        stopAudio();
      }

      setVersion(v => v + 1);
      setNotice("Müzik yayından kaldırıldı.");

    } catch (e) {
      setNotice(e.message);
    }
  }

  // YOUTUBE BAGLANTISI

  function selectYoutube(e) {
    e.preventDefault();

    let id = youtube.trim();

    try {
      const url = new URL(id);

      if (
        url.hostname === "youtu.be"
      ) {
        id = url.pathname.split("/")[1];
      } else if (
        ["youtube.com", "www.youtube.com", "m.youtube.com"]
          .includes(url.hostname)
      ) {
        id =
          url.searchParams.get("v") ||
          url.pathname.split("/")[2];
      } else {
        id = "";
      }
    } catch {}

    if (!/^[A-Za-z0-9_-]{11}$/.test(id || "")) {
      setNotice("Geçerli YouTube bağlantısı gir.");
      return;
    }

    stopAudio();

    onSelect?.({
      type: "youtube",
      videoId: id,
      title: "YouTube videosu"
    });
  }

  function changeTab(value) {
    stopAudio();
    setPage(0);
    setTab(value);
    setCategory("all");
    setNotice("");
  }

  function changeEdit(key, value) {
    setEditing(old => ({
      ...old,
      [key]: value
    }));
  }

  return (
    <section className="card music-library">

      <div className="heading">
        <div>
          <span className="eyebrow">
            CAN SOFTWARE MUSIC TECHNOLOGIES
          </span>
          <h2>CAN SOCIAL MUSIC</h2>
          <p>V6.1 FINAL · Müzik Kütüphanesi</p>
        </div>

        {onClose && (
          <button
            type="button"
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

      <div className="actions">

        <button
          type="button"
          className={tab === "library" ? "" : "ghost"}
          onClick={() => changeTab("library")}
        >
          Müzikler
        </button>

        <button
          type="button"
          className={tab === "youtube" ? "" : "ghost"}
          onClick={() => changeTab("youtube")}
        >
          YouTube
        </button>

        {admin && (
          <>
            <button
              type="button"
              className="ghost"
              onClick={() => changeTab("upload")}
            >
              + MP3 Yükle
            </button>

            <button
              type="button"
              className="ghost"
              onClick={() => changeTab("bulk")}
            >
              Toplu Yükle
            </button>

            <button
              type="button"
              className="ghost"
              onClick={() => changeTab("manage")}
            >
              Müzik Yönetimi
            </button>
          </>
        )}

      </div>

      {notice && (
        <div className="message">
          {notice}
          <button
            type="button"
            className="plain"
            onClick={() => setNotice("")}
          >
            ×
          </button>
        </div>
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

          <div className="actions">
            {[
              ["all", "Tümü"],
              ["turkish", "Türkçe"],
              ["global", "Global"],
              ["trending", "Trend"],
              ["favorites", "Favoriler"]
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={
                  category === id ? "" : "ghost"
                }
                onClick={() => {
                  setCategory(id);
                  setPage(0);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {selected && (
            <section
              className="card"
              style={{
                borderColor: "#ff1744",
                margin: "15px 0"
              }}
            >

              <div className="song">
                <div className="song-cover">♫</div>

                <div className="grow">
                  <strong>{selected.title}</strong>
                  <small>{selected.artist}</small>
                </div>

                <button
                  type="button"
                  className="ghost"
                  onClick={stopAudio}
                >
                  ×
                </button>
              </div>

              {audioLoading && (
                <p>Müzik hazırlanıyor...</p>
              )}

              <audio
                ref={player}
                key={selected.id}
                src={audioUrl || undefined}
                controls
                playsInline
                preload="metadata"
                style={{ width: "100%" }}
                onLoadedMetadata={e => {
                  const audio = e.currentTarget;

                  if (Number.isFinite(audio.duration)) {
                    const length = Math.max(
                      1,
                      Math.floor(audio.duration)
                    );

                    setActualDuration(length);

                    setDuration(d =>
                      Math.min(d, length)
                    );
                  }

                  audio.currentTime = start;
                }}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onError={e => {
                  if (audioUrl) {
                    setNotice(
                      "Ses dosyası oynatılamadı. Hata kodu: " +
                      (e.currentTarget.error?.code || "?")
                    );
                  }
                }}
                onTimeUpdate={e => {
                  const audio = e.currentTarget;

                  if (
                    audio.currentTime >=
                    start + clipLength
                  ) {
                    audio.pause();
                    audio.currentTime = start;
                  }
                }}
              />

              <label>
                Başlangıç: {time(start)}

                <input
                  type="range"
                  min="0"
                  max={maxStart}
                  step="1"
                  value={Math.min(start, maxStart)}
                  onChange={e =>
                    changeStart(e.target.value)
                  }
                />
              </label>

              <label>
                Klip süresi: {clipLength} saniye

                <input
                  type="range"
                  min="1"
                  max={Math.min(60, songLength)}
                  step="1"
                  value={clipLength}
                  onChange={e =>
                    changeDuration(e.target.value)
                  }
                />
              </label>

              <div className="actions">

                <button
                  type="button"
                  className="ghost"
                  disabled={!audioUrl}
                  onClick={() =>
                    playing
                      ? player.current?.pause()
                      : playClip()
                  }
                >
                  {playing
                    ? "Ⅱ Duraklat"
                    : "▶ Klibi Oynat"}
                </button>

                {onSelect && (
                  <button
                    type="button"
                    onClick={() =>
                      addSong(selected, true)
                    }
                  >
                    + Bu Bölümü Ekle
                  </button>
                )}

              </div>

            </section>
          )}

          {loading && <p>Müzikler yükleniyor...</p>}

          {!loading && !songs.length && (
            <p>Hazır müzik bulunamadı.</p>
          )}

          {songs.map(song => (
            <article
              key={song.id}
              className="song"
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                alignItems: "center",
                marginBottom: 10,
                padding: 12
              }}
            >

              {song.coverUrl ? (
                <img
                  src={song.coverUrl}
                  alt="Albüm kapağı"
                  width="48"
                  height="48"
                  loading="lazy"
                  style={{
                    objectFit: "cover",
                    borderRadius: 8
                  }}
                />
              ) : (
                <div className="song-cover">♫</div>
              )}

              <div
                className="grow"
                style={{ minWidth: 100 }}
              >
                <strong>{song.title}</strong>
                <small>
                  {song.artist} · {time(song.duration)}
                </small>

                {!song.published && (
                  <small>Yayında değil</small>
                )}
              </div>

              <button
                type="button"
                className="ghost"
                onClick={() => favorite(song.id)}
              >
                {favorites.includes(song.id)
                  ? "♥"
                  : "♡"}
              </button>

              <button
                type="button"
                className="ghost"
                onClick={() => preview(song)}
              >
                ▶ Dinle
              </button>

              {onSelect && song.published && (
                <button
                  type="button"
                  onClick={() => addSong(song)}
                  style={{
                    background: "#e71946",
                    color: "#fff",
                    whiteSpace: "nowrap"
                  }}
                >
                  + Ekle
                </button>
              )}

              {admin && tab === "manage" && (
                <>
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => setEditing({ ...song })}
                  >
                    Düzenle
                  </button>

                  <button
                    type="button"
                    className="ghost"
                    onClick={() => unpublish(song)}
                  >
                    Yayından Kaldır
                  </button>
                </>
              )}

            </article>
          ))}

          <div className="actions">

            <button
              type="button"
              className="ghost"
              disabled={page === 0}
              onClick={() =>
                setPage(p => Math.max(0, p - 1))
              }
            >
              Önceki
            </button>

            <small>
              {page + 1} / {
                Math.max(
                  1,
                  Math.ceil(total / PAGE_SIZE)
                )
              }
            </small>

            <button
              type="button"
              className="ghost"
              disabled={
                (page + 1) * PAGE_SIZE >= total
              }
              onClick={() => setPage(p => p + 1)}
            >
              Sonraki
            </button>

          </div>
        </>
      )}

      {admin && tab === "upload" && (
        <form onSubmit={singleUpload}>

          <h3>Yeni Müzik Yükle</h3>

          <input
            name="title"
            placeholder="Şarkı adı"
            required
          />

          <input
            name="artist"
            placeholder="Sanatçı"
            required
          />

          <input
            name="album"
            placeholder="Albüm"
          />

          <input
            name="category"
            defaultValue="pop"
            placeholder="Kategori"
          />

          <select name="language">
            <option value="turkish">Türkçe</option>
            <option value="global">Global</option>
          </select>

          <label>
            MP3 Dosyası
            <input
              type="file"
              name="audio"
              accept=".mp3,audio/mpeg"
              required
            />
          </label>

          <label>
            Albüm Kapağı
            <input
              type="file"
              name="cover"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>

          <label>
            <input
              type="checkbox"
              name="trending"
            />
            Trend müzik olarak göster
          </label>

          <button disabled={busy}>
            {busy
              ? "Yükleniyor..."
              : "Müziği Yayınla"}
          </button>

        </form>
      )}

      {admin && tab === "bulk" && (
        <form onSubmit={bulkUpload}>

          <h3>Toplu MP3 Yükleme</h3>

          <p>
            Dosya adı: Sanatçı - Şarkı.mp3
          </p>

          <input
            type="file"
            name="files"
            accept=".mp3,audio/mpeg"
            multiple
            required
          />

          <input
            name="category"
            defaultValue="pop"
          />

          <select name="language">
            <option value="turkish">Türkçe</option>
            <option value="global">Global</option>
          </select>

          <button disabled={busy}>
            {busy
              ? "Yükleniyor..."
              : "Tüm Müzikleri Yükle"}
          </button>

        </form>
      )}

      {tab === "youtube" && (
        <form onSubmit={selectYoutube}>

          <h3>YouTube Videosu Ekle</h3>

          <input
            value={youtube}
            onChange={e =>
              setYoutube(e.target.value)
            }
            placeholder="YouTube video bağlantısı"
            required
          />

          <button
            disabled={!onSelect}
          >
            + Videoyu Ekle
          </button>

          <small>
            YouTube videosu yerleşik oynatıcıyla
            gösterilir; MP3 olarak indirilmez.
          </small>

        </form>
      )}

      {editing && admin && (
        <div className="overlay">

          <section className="modal card">

            <h2>Müziği Düzenle</h2>

            <form onSubmit={updateSong}>

              {["title", "artist", "album", "category"]
                .map(key => (
                  <label key={key}>
                    {{
                      title: "Şarkı adı",
                      artist: "Sanatçı",
                      album: "Albüm",
                      category: "Kategori"
                    }[key]}

                    <input
                      value={editing[key] || ""}
                      onChange={e =>
                        changeEdit(key, e.target.value)
                      }
                    />
                  </label>
                ))}

              <select
                value={editing.language}
                onChange={e =>
                  changeEdit("language", e.target.value)
                }
              >
                <option value="turkish">Türkçe</option>
                <option value="global">Global</option>
              </select>

              <label>
                <input
                  type="checkbox"
                  checked={Boolean(editing.published)}
                  onChange={e =>
                    changeEdit("published", e.target.checked)
                  }
                />
                Yayında
              </label>

              <label>
                <input
                  type="checkbox"
                  checked={Boolean(editing.trending)}
                  onChange={e =>
                    changeEdit("trending", e.target.checked)
                  }
                />
                Trend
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

          </section>

        </div>
      )}

    </section>
  );
}
