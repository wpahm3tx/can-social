
import React, {
  useEffect,
  useState,
  useRef
} from "react";

import {
  createClient
} from "@supabase/supabase-js";

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

export default function Music({
  onSelect,
  onClose
}) {

  const [songs, setSongs] = useState([]);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState(false);
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [start, setStart] = useState(0);
  const [duration, setDuration] = useState(30);
  const [uploading, setUploading] = useState(false);
  const [youtube, setYoutube] = useState("");
  const [videoId, setVideoId] = useState("");

  const audioRef = useRef(null);
  const endRef = useRef(null);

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

  async function load() {
    setLoading(true);

    try {
      const role = await db.rpc("social_is_admin");

      setAdmin(role.data === true);

      const rows = check(
        await db.from("social_music")
          .select("*")
          .eq("published", true)
          .order("created_at", {
            ascending: false
          })
      );

      const result = await Promise.all(
        rows.map(async song => {

          const audio = await db.storage
            .from("music-library")
            .createSignedUrl(
              song.audio_path,
              3600
            );

          let cover = null;

          if (song.cover_path) {
            const image = await db.storage
              .from("music-library")
              .createSignedUrl(
                song.cover_path,
                3600
              );

            cover = image.data?.signedUrl;
          }

          return {
            ...song,
            audio: audio.data?.signedUrl,
            cover
          };

        })
      );

      setSongs(result);

    } catch (e) {
      setNotice(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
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

    if (!song.audio) {
      setNotice("Ses dosyası bulunamadı.");
      return;
    }

    try {
      const audio = new Audio(song.audio);

      audioRef.current = audio;

      endRef.current = offset + length;

      audio.onloadedmetadata = () => {
        audio.currentTime = offset;
      };

      audio.ontimeupdate = () => {
        if (
          audio.currentTime >= endRef.current
        ) {
          stop();
        }
      };

      audio.onended = stop;

      await audio.play();

      setPlaying(song.id);

    } catch {
      setNotice("Müzik oynatılamadı.");
    }
  }

  function choose(song) {
    stop();
    setSelected(song);
    setStart(0);

    setDuration(
      Math.min(30, song.duration || 30)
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
  }

  async function uploadSong(e) {
    e.preventDefault();

    const form = e.currentTarget;
    const data = new FormData(form);

    const audio = data.get("audio");
    const cover = data.get("cover");

    setUploading(true);
    setNotice("");

    const uploaded = [];

    try {

      if (!audio?.size) {
        throw new Error("MP3 dosyası seç.");
      }

      if (audio.size > 20 * 1024 * 1024) {
        throw new Error(
          "Müzik en fazla 20 MB olabilir."
        );
      }

      if (
        !["audio/mpeg", "audio/mp3"]
          .includes(audio.type)
      ) {
        throw new Error("MP3 dosyası seç.");
      }

      const songId = crypto.randomUUID();

      const audioPath =
        "songs/" + songId + ".mp3";

      let coverPath = null;

      check(await db.storage
        .from("music-library")
        .upload(audioPath, audio, {
          contentType: "audio/mpeg"
        })
      );

      uploaded.push(audioPath);

      if (cover?.size) {

        const types = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        if (!types[cover.type]) {
          throw new Error(
            "Geçersiz albüm kapağı."
          );
        }

        coverPath =
          "covers/" + songId + "." +
          types[cover.type];

        check(await db.storage
          .from("music-library")
          .upload(coverPath, cover, {
            contentType: cover.type
          })
        );

        uploaded.push(coverPath);
      }

      const objectUrl =
        URL.createObjectURL(audio);

      let seconds = 0;

      try {
        seconds = await new Promise(
          (resolve, reject) => {

            const player =
              new Audio(objectUrl);

            player.onloadedmetadata = () => {
              resolve(
                Math.floor(player.duration)
              );
            };

            player.onerror = reject;
          }
        );
      } finally {
        URL.revokeObjectURL(objectUrl);
      }

      check(await db
        .from("social_music")
        .insert({
          id: songId,
          title: data.get("title").trim(),
          artist: data.get("artist").trim(),
          album: data.get("album"),
          category: data.get("category"),
          language: data.get("language"),
          duration: seconds,
          audio_path: audioPath,
          cover_path: coverPath,
          trending:
            data.get("trending") === "on",
          published: true
        })
      );

      uploaded.length = 0;

      form.reset();

      setNotice("Müzik kütüphaneye eklendi.");

      await load();

      setTab("all");

    } catch (e) {

      if (uploaded.length) {
        await db.storage
          .from("music-library")
          .remove(uploaded);
      }

      setNotice(
        e.message || "Yükleme başarısız."
      );

    } finally {
      setUploading(false);
    }
  }

  function youtubeId(value) {
    try {
      const u = new URL(value);
      let id = "";

      if (u.hostname === "youtu.be") {
        id = u.pathname.split("/")[1];
      } else if ([
        "youtube.com",
        "www.youtube.com",
        "music.youtube.com",
        "m.youtube.com"
      ].includes(u.hostname)) {
        id = u.searchParams.get("v") ||
          u.pathname.match(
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
      tab === song.language ||
      (tab === "trending" && song.trending)
    );
  });

  return (
    <section className="card music-library">

      <div className="heading">
        <h2>♫ CAN SOCIAL MUSIC</h2>

        {onClose && (
          <button onClick={onClose}>×</button>
        )}
      </div>

      <div className="categories">

        {[
          ["all", "Senin İçin"],
          ["turkish", "🇹🇷 Türkçe"],
          ["global", "🌍 Global"],
          ["trending", "🔥 Trendler"],
          ["youtube", "YouTube"],
          ...(admin
            ? [["upload", "Müzik Yönetimi"]]
            : [])
        ].map(([id, label]) => (

          <button
            key={id}
            className={
              tab === id ? "" : "ghost"
            }
            onClick={() => {
              stop();
              setSelected(null);
              setQuery("");
              setTab(id);
            }}
          >
            {label}
          </button>

        ))}

      </div>

      {notice && (
        <p className="message">{notice}</p>
      )}

      {!["youtube","upload"].includes(tab) && (
        <>

          <input
            placeholder="Şarkı veya sanatçı ara..."
            value={query}
            onChange={e =>
              setQuery(e.target.value)
            }
          />

          <h3>Hazır Müzikler</h3>

          {loading && (
            <p>Müzikler yükleniyor...</p>
          )}

          {filtered.map(song => (

            <div className="song" key={song.id}>

              {song.cover ? (
                <img
                  src={song.cover}
                  alt="Albüm kapağı"
                />
              ) : (
                <div className="song-cover">♫</div>
              )}

              <div className="grow">

                <strong>{song.title}</strong>

                <small>{song.artist}</small>

                <small>{song.album}</small>

              </div>

              <button
                className="ghost"
                onClick={() => play(song)}
              >
                {playing === song.id
                  ? "■" : "▶"}
              </button>

              <button onClick={() => choose(song)}>
                ＋
              </button>

            </div>

          ))}

          {!loading && !filtered.length && (
            <p>
              Bu kategoride henüz müzik yok.
            </p>
          )}

        </>
      )}

      {selected && (

        <div className="card">

          <h3>{selected.title}</h3>

          <p>{selected.artist}</p>

          <label>Müzik Süresi</label>

          <div className="categories">

            {[15,30,60].filter(n =>
              n <= (selected.duration || 30)
            ).map(n => (

              <button
                key={n}
                className={
                  duration === n
                    ? "" : "ghost"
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

          <label>
            Başlangıç: {start}. saniye
          </label>

          <input
            type="range"
            min="0"
            max={Math.max(
              0,
              selected.duration - duration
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

          <div className="actions">

            <button
              className="ghost"
              onClick={() =>
                play(selected, start, duration)
              }
            >
              {playing === selected.id
                ? "Durdur"
                : "Önizle"}
            </button>

            <button onClick={confirmMusic}>
              Müziği Ekle
            </button>

          </div>

        </div>

      )}

      {tab === "upload" && admin && (

        <form onSubmit={uploadSong}>

          <h3>Kütüphaneye Müzik Ekle</h3>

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

          <select name="language">
            <option value="turkish">Türkçe</option>
            <option value="global">Global</option>
          </select>

          <select name="category">
            {[
              "Pop",
              "Rap",
              "Arabesk",
              "Rock",
              "Türkü",
              "Elektronik",
              "Duygusal",
              "Diğer"
            ].map(c => (
              <option key={c}>{c}</option>
            ))}
          </select>

          <label>MP3 dosyası</label>

          <input
            type="file"
            name="audio"
            accept=".mp3,audio/mpeg"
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

          <button disabled={uploading}>
            {uploading
              ? "Yükleniyor..."
              : "Müziği Yayınla"}
          </button>

        </form>

      )}

      {tab === "youtube" && (

        <>

          <input
            placeholder="Şarkı veya sanatçı ara..."
            value={query}
            onChange={e =>
              setQuery(e.target.value)
            }
          />

          <button onClick={() =>
            window.open(
              "https://www.youtube.com/results?search_query=" +
              encodeURIComponent(query || "music"),
              "_blank",
              "noopener,noreferrer"
            )
          }>
            YouTube'da Ara
          </button>

          <input
            placeholder="YouTube bağlantısı"
            value={youtube}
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
              setNotice(
                "Geçerli video bağlantısı gir."
              );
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
