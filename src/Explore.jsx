
import React, { useEffect, useState } from "react";

export default function Explore({
  db,
  user,
  logo,
  onProfile,
  onPost
}) {
  const [query, setQuery] = useState("");
  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState([]);
  const [category, setCategory] = useState("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      setLoading(true);

      const result = await db.rpc("social_explore");

      if (result.error) throw result.error;

      const users = await db
        .from("profiles")
        .select("id,username,full_name,avatar_url,bio")
        .limit(500);

      if (users.error) throw users.error;

      const status = await db
        .from("social_status")
        .select("user_id,verified");

      if (status.error) throw status.error;

      setPeople(users.data.map(p => ({
        ...p,
        verified: status.data.some(v =>
          v.user_id === p.id && v.verified
        )
      })));

      const items = await Promise.all(
        result.data.map(async p => {
          let mediaUrl = null;

          if (p.media_path) {
            const signed = await db.storage
              .from("social-media")
              .createSignedUrl(p.media_path, 3600);

            mediaUrl = signed.data?.signedUrl || null;
          }

          return {
            ...p,
            mediaUrl
          };
        })
      );

      setPosts(items);

    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function Badge({ verified }) {
    if (!verified) return null;

    return (
      <svg width="18" height="18"
        viewBox="0 0 24 24"
        style={{
          verticalAlign: "middle",
          marginLeft: 5
        }}>
        <path
          fill="#3897E9"
          d="M12 0L15 3L19 2L20 6L24 9L22 12L24 16L20 19L19 23L15 22L12 24L9 22L5 23L4 19L0 16L2 12L0 9L4 6L5 2L9 3Z"
        />
        <path
          d="M6 12L10 16L18 8"
          stroke="white"
          strokeWidth="2.8"
          fill="none"
        />
      </svg>
    );
  }

  const q = query.trim()
    .replace(/^@/, "")
    .toLocaleLowerCase("tr-TR");

  const found = people.filter(p =>
    p.id !== user.id &&
    ((p.username || "") + " " + (p.full_name || ""))
      .toLocaleLowerCase("tr-TR")
      .includes(q)
  );

  const content = posts.filter(p =>
    (category === "all" || p.kind === category) &&
    (!q || (p.body || "")
      .toLocaleLowerCase("tr-TR")
      .includes(q))
  );

  return (
    <section className="explore">
      <h2>Keşfet</h2>

      <input
        placeholder="Kullanıcı veya içerik ara..."
        value={query}
        onChange={e => setQuery(e.target.value)}
      />

      <div className="categories">
        {[
          ["all", "Senin İçin"],
          ["post", "Gönderiler"],
          ["reel", "Reels"]
        ].map(([id, label]) => (
          <button
            key={id}
            className={category === id ? "" : "ghost"}
            onClick={() => setCategory(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="message">{error}</p>}
      {loading && <p>İçerikler yükleniyor...</p>}

      {q && (
        <section className="card">
          <h3>Kullanıcılar</h3>

          {found.map(p => (
            <button
              key={p.id}
              className="explore-user"
              onClick={() => onProfile(p.id)}
            >
              <img
                src={p.avatar_url || logo}
                alt="Profil"
              />

              <div>
                <strong>
                  @{p.username}
                  <Badge verified={p.verified} />
                </strong>
                <small>{p.full_name}</small>
              </div>
            </button>
          ))}

          {!found.length && (
            <p>Kullanıcı bulunamadı.</p>
          )}
        </section>
      )}

      <h3>
        {q ? "Arama Sonuçları" : "Öne Çıkan İçerikler"}
      </h3>

      <div className="explore-grid">
        {content.map(p => (
          <button
            className="explore-tile"
            key={p.id}
            onClick={() => onPost(p)}
          >
            {p.mediaUrl ? (
              p.media_type === "video" ? (
                <video
                  src={p.mediaUrl}
                  muted
                  playsInline
                  preload="metadata"
                />
              ) : (
                <img src={p.mediaUrl} alt="Gönderi" />
              )
            ) : (
              <div className="explore-text">
                {p.body}
              </div>
            )}

            {p.kind === "reel" && (
              <span className="reel-symbol">▶</span>
            )}
          </button>
        ))}
      </div>

      {!loading && !content.length && (
        <p>Gösterilecek içerik bulunamadı.</p>
      )}
    </section>
  );
}
