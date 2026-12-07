
import React, { useEffect, useState, useRef } from "react";

const API = "https://api.openverse.org/v1/audio/";

export default function Music({ onSelect, onClose }) {
  const [tab, setTab] = useState("global");
  const [query, setQuery] = useState("");
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [playing, setPlaying] = useState(null);
  const [youtube, setYoutube] = useState("");
  const [videoId, setVideoId] = useState("");

  const audioRef = useRef(null);
  const requestId = useRef(0);

  function validUrl(value) {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }

  function stopMusic() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    setPlaying(null);
  }

  async function fetchMusic(term, category = true) {
    const params = new URLSearchParams({
      license: "cc0,pdm",
      page_size: "20",
      mature: "false"
    });

    if (term) {
      params.set("q", term);
    }

    if (category) {
      params.set("category", "music");
    }

    const response = await fetch(
      API + "?" + params.toString()
    );

    if (!response.ok) {
      throw new Error("Müzik servisi: HTTP " + response.status);
    }

    const data = await response.json();

    return (data.results || [])
      .filter(song =>
        ["cc0", "pdm"].includes(song.license) &&
        validUrl(song.url)
      )
      .map(song => ({
        id: song.id,
        title: song.title || "İsimsiz müzik",
        artist: song.creator || "Bilinmeyen sanatçı",
        url: song.url,
        thumbnail: validUrl(song.thumbnail)
          ? song.thumbnail : null,
        license: song.license,
        link: song.foreign_landing_url,
        duration: song.duration,
        source: song.source
      }));
  }

  async function loadMusic(
    search = "",
    region = tab
  ) {
    const current = ++requestId.current;

    stopMusic();
    setLoading(true);
    setNotice("");
    setSongs([]);

    let terms;

    if (search.trim()) {
      terms = [search.trim()];
    } else if (region === "turkish") {
      terms = [
        "Turkish music",
        "Türkçe",
        "Türkü",
        "Anatolian music",
        "Bağlama",
        "Turkish folk"
      ];
    } else if (region === "popular") {
      terms = [
        "pop",
        "rock",
        "electronic",
        "hip hop"
      ];
    } else {
      terms = [
        "",
        "music",
        "piano",
        "instrumental"
      ];
    }

    try {
      const results = [];
      let failed = 0;

      for (const term of terms) {
        if (current !== requestId.current) return;

        try {
          const rows = await fetchMusic(term);
          results.push(...rows);

          const unique = Array.from(
            new Map(
              results.map(song => [song.id, song])
            ).values()
          );

          setSongs(unique);

          if (unique.length >= 40) break;

        } catch {
          failed++;
        }
      }

      if (
        !results.length &&
        search.trim() &&
        current === requestId.current
      ) {
        try {
          results.push(
            ...await fetchMusic(search.trim(), false)
          );
        } catch {
          failed++;
        }
      }

      if (current !== requestId.current) return;

      const unique = Array.from(
        new Map(
          results.map(song => [song.id, song])
        ).values()
      );

      setSongs(unique);

      if (!unique.length) {
        setNotice(
          failed === terms.length
            ? "Müzik servisine bağlanılamadı. Tekrar dene."
            : "Bu kategoride uygun lisanslı müzik bulunamadı."
        );
      }

    } catch (error) {
      if (current === requestId.current) {
        setNotice(error.message);
      }
    } finally {
      if (current === requestId.current) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    loadMusic("", "global");

    return () => {
      requestId.current++;
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  function changeTab(value) {
    setTab(value);
    setQuery("");
    setNotice("");
    stopMusic();

    if (value !== "youtube") {
      loadMusic("", value);
    } else {
      requestId.current++;
      setLoading(false);
    }
  }

  async function playSong(song) {
    if (playing === song.id) {
      stopMusic();
      return;
    }

    stopMusic();
    setNotice("");

    try {
      const audio = new Audio(song.url);

      audioRef.current = audio;
      audio.volume = 0.8;

      audio.onended = () => {
        if (audioRef.current === audio) {
          setPlaying(null);
        }
      };

      await audio.play();

      if (audioRef.current === audio) {
        setPlaying(song.id);
      } else {
        audio.pause();
      }

    } catch {
      setNotice(
        "Bu müzik oynatılamıyor. Başka bir şarkı dene."
      );
    }
  }

  function selectSong(song) {
    stopMusic();

    if (onSelect) {
      onSelect({
        type: "openverse",
        title: song.title,
        artist: song.artist,
        url: song.url,
        license: song.license,
        link: song.link
      });
    }
  }

  function durationText(ms) {
    if (!ms) return "";

    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);

    return minutes + ":" +
      String(seconds % 60).padStart(2, "0");
  }

  function parseYoutube(value) {
    try {
      const url = new URL(value.trim());

      let id = "";

      if (url.hostname === "youtu.be") {
        id = url.pathname.split("/")[1];

      } else if ([
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "music.youtube.com"
      ].includes(url.hostname)) {
        id = url.searchParams.get("v") ||
          url.pathname.match(
            /^\/(?:shorts|embed)\/([^/]+)/
          )?.[1];
      }

      return /^[A-Za-z0-9_-]{11}$/.test(id || "")
        ? id : "";

    } catch {
      return "";
    }
  }

  function previewYoutube() {
    const id = parseYoutube(youtube);

    if (!id) {
      setNotice("Geçerli YouTube bağlantısı gir.");
      return;
    }

    setNotice("");
    setVideoId(id);
  }

  return (
    <section className="card music-library">

      <div className="heading">
        <h2>♫ CAN SOCIAL MUSIC</h2>

        {onClose && (
          <button onClick={() => {
            stopMusic();
            onClose();
          }}>
            ×
          </button>
        )}
      </div>

      <p className="music-subtitle">
        Türkçe ve global müzik dünyası
      </p>

      <div className="categories">

        {[
          ["global", "🌍 Global"],
          ["turkish", "🇹🇷 Türkçe"],
          ["popular", "🔥 Pop / Rock"],
          ["youtube", "▶ YouTube"]
        ].map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "" : "ghost"}
            onClick={() => changeTab(id)}
          >
            {label}
          </button>
        ))}

      </div>

      {notice && (
        <p className="message">{notice}</p>
      )}

      {tab !== "youtube" && (
        <>

          <form onSubmit={e => {
            e.preventDefault();
            loadMusic(query);
          }}>

            <input
              placeholder="Şarkı veya sanatçı ara..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />

            <button>Müzik Ara</button>

          </form>

          <div className="categories">

            {[
              ["Pop", "pop"],
              ["Rap", "rap"],
              ["Rock", "rock"],
              ["Türkü", "Turkish folk"],
              ["Duygusal", "sad music"],
              ["Hareketli", "dance music"],
              ["Piyano", "piano"]
            ].map(([label, value]) => (
              <button
                key={value}
                className="ghost"
                onClick={() => {
                  setQuery(value);
                  loadMusic(value);
                }}
              >
                {label}
              </button>
            ))}

          </div>

          <h3>
            {query
              ? "Arama Sonuçları"
              : tab === "turkish"
              ? "Türkçe Müzikler"
              : "Senin İçin Müzikler"}
          </h3>

          {loading && (
            <p>Hazır müzikler yükleniyor...</p>
          )}

          {songs.map(song => (
            <div className="song" key={song.id}>

              {song.thumbnail ? (
                <img
                  src={song.thumbnail}
                  alt="Müzik kapağı"
                  onError={e => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <div className="song-cover">♫</div>
              )}

              <div className="grow">

                <strong>{song.title}</strong>

                <small>
                  {song.artist}
                </small>

                <small>
                  {song.license.toUpperCase()}
                  {" · "}
                  {durationText(song.duration)}
                </small>

                {validUrl(song.link) && (
                  <a
                    href={song.link}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Müzik kaynağı
                  </a>
                )}

              </div>

              <button
                className="ghost"
                onClick={() => playSong(song)}
              >
                {playing === song.id ? "■" : "▶"}
              </button>

              {onSelect && (
                <button
                  onClick={() => selectSong(song)}
                >
                  ＋
                </button>
              )}

            </div>
          ))}

          {!loading && !songs.length && (
            <button
              onClick={() => loadMusic(query)}
            >
              Tekrar Dene
            </button>
          )}

        </>
      )}

      {tab === "youtube" && (
        <>

          <h3> YouTube Müzikleri </h3>

          <input
            placeholder="Şarkı veya sanatçı adı..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />

          <button onClick={() => {
            window.open(
              "https://www.youtube.com/results?search_query=" +
              encodeURIComponent(query || "Türkçe müzik"),
              "_blank",
              "noopener,noreferrer"
            );
          }}>
            YouTube'da Şarkı Ara
          </button>

          <p>
            İstediğin şarkının YouTube bağlantısını
            kopyalayıp aşağıya yapıştır.
          </p>

          <input
            placeholder="YouTube video bağlantısı"
            value={youtube}
            onChange={e => {
              setYoutube(e.target.value);
              setVideoId("");
            }}
          />

          <button onClick={previewYoutube}>
            Şarkıyı Göster
          </button>

          {videoId && (
            <>

              <iframe
                className="youtube-player"
                src={
                  "https://www.youtube-nocookie.com/embed/" +
                  videoId
                }
                title="YouTube müzik videosu"
                allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />

              {onSelect && (
                <button onClick={() => onSelect({
                  type: "youtube",
                  videoId,
                  title: "YouTube videosu"
                })}>
                  Paylaşıma Ekle
                </button>
              )}

            </>
          )}

        </>
      )}

    </section>
  );
}
