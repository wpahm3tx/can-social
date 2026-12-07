
import React, { useState, useEffect } from "react";

export default function Music({ onSelect, onClose }) {
  const [tab, setTab] = useState("openverse");
  const [query, setQuery] = useState("");
  const [songs, setSongs] = useState([]);
  const [playing, setPlaying] = useState(null);
  const [youtube, setYoutube] = useState("");
  const [videoId, setVideoId] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function search(term = "") {
    setLoading(true);
    setNotice("");

    try {
      const params = new URLSearchParams({
        q: term || "music",
        license: "cc0,pdm",
        category: "music",
        page_size: "20",
        mature: "false"
      });

      const response = await fetch(
        "https://api.openverse.org/v1/audio/?" +
        params.toString()
      );

      if (!response.ok) {
        throw new Error(
          "Müzik servisi şu anda yanıt vermiyor."
        );
      }

      const data = await response.json();

      setSongs((data.results || []).filter(s =>
        ["cc0", "pdm"].includes(s.license) &&
        s.url?.startsWith("https://")
      ));

    } catch (e) {
      setNotice(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    search();
  }, []);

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
          <button onClick={onClose}>×</button>
        )}
      </div>

      <div className="categories">
        <button
          className={tab === "openverse" ? "" : "ghost"}
          onClick={() => setTab("openverse")}
        >
          Hazır Müzikler
        </button>

        <button
          className={tab === "youtube" ? "" : "ghost"}
          onClick={() => setTab("youtube")}
        >
          YouTube
        </button>
      </div>

      {notice && <p className="message">{notice}</p>}

      {tab === "openverse" && (
        <>
          <form onSubmit={e => {
            e.preventDefault();
            search(query);
          }}>
            <input
              placeholder="Şarkı veya sanatçı ara..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />

            <button>Şarkı Ara</button>
          </form>

          <div className="categories">
            {[
              "Pop", "Rock", "Rap",
              "Piano", "Electronic",
              "Cinematic"
            ].map(name => (
              <button
                className="ghost"
                key={name}
                onClick={() => {
                  setQuery(name);
                  search(name);
                }}
              >
                {name}
              </button>
            ))}
          </div>

          {loading && <p>Müzikler yükleniyor...</p>}

          {songs.map(song => (
            <div className="song" key={song.id}>
              <div className="song-cover">♫</div>

              <div className="grow">
                <strong>{song.title}</strong>
                <small>{song.creator || "Sanatçı belirtilmemiş"}</small>
                <small>{song.license.toUpperCase()}</small>

                {song.foreign_landing_url?.startsWith("https://") && (
                  <a
                    href={song.foreign_landing_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Kaynak ve kullanım bilgileri
                  </a>
                )}

                {playing === song.id && (
                  <audio
                    src={song.url}
                    autoPlay
                    controls
                    onError={() => setNotice(
                      "Bu ses dosyası oynatılamıyor."
                    )}
                  />
                )}
              </div>

              <button
                className="ghost"
                onClick={() => setPlaying(
                  playing === song.id ? null : song.id
                )}
              >
                {playing === song.id ? "■" : "▶"}
              </button>

              {onSelect && (
                <button onClick={() => onSelect({
                  type: "openverse",
                  url: song.url,
                  title: song.title,
                  artist: song.creator || "",
                  license: song.license,
                  link: song.foreign_landing_url
                })}>
                  ＋
                </button>
              )}
            </div>
          ))}

          {!loading && !songs.length && (
            <p>Uygun müzik bulunamadı.</p>
          )}
        </>
      )}

      {tab === "youtube" && (
        <>
          <h3>YouTube Videosu Ekle</h3>

          <a
            href="https://www.youtube.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            YouTube'da şarkı bul
          </a>

          <input
            placeholder="YouTube video bağlantısı"
            value={youtube}
            onChange={e => setYoutube(e.target.value)}
          />

          <button onClick={previewYoutube}>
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
                title="YouTube video"
                allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />

              {onSelect && (
                <button onClick={() => onSelect({
                  type: "youtube",
                  videoId
                })}>
                  Videoyu Ekle
                </button>
              )}
            </>
          )}

          <small>
            YouTube videoları görünür video oynatıcısı
            üzerinden oynatılır.
          </small>
        </>
      )}
    </section>
  );
}
