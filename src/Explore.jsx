
import React, {
  useEffect,
  useState
} from "react";

import RoleBadge from "./RoleBadge.jsx";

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
    setLoading(true);
    setError("");

    try {
      const results = await Promise.all([
        db.rpc("social_explore"),

        db.from("profiles")
          .select("id,username,full_name,avatar_url,bio")
          .limit(1000),

        db.from("social_status")
          .select("user_id,verified"),

        db.rpc("social_public_roles")
      ]);

      for (const result of results) {
        if (result.error) throw result.error;
      }

      const status = results[2].data || [];
      const roles = results[3].data || [];

      setPeople((results[1].data || []).map(p => ({
        ...p,

        verified: status.some(s =>
          s.user_id === p.id && s.verified
        ),

        role: roles.find(r =>
          r.user_id === p.id
        )?.role || null
      })));

      const items = await Promise.all(
        (results[0].data || []).map(async p => {
          let mediaUrl = null;

          if (p.media_path) {
            const result = await db.storage
              .from("social-media")
              .createSignedUrl(p.media_path, 3600);

            mediaUrl = result.data?.signedUrl || null;
          }

          return { ...p, mediaUrl };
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

    const timer = setInterval(load, 60000);

    return () => clearInterval(timer);
  }, []);

  const q = query.trim()
    .replace(/^@/, "")
    .toLocaleLowerCase("tr-TR");

  const found = people.filter(p =>
    p.id !== user.id &&
    [
      p.username,
      p.full_name
    ].join(" ")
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
              className="explore-user"
              key={p.id}
              onClick={() => onProfile(p.id)}
            >

              <img
                src={p.avatar_url || logo}
                alt="Profil"
              />

              <div className="grow">

                <div className="account-name">

                  <strong>@{p.username}</strong>

                  <RoleBadge
                    role={p.role}
                    verified={p.verified}
                  />

                </div>

                <small>{p.full_name}</small>

              </div>

            </button>

          ))}

          {!found.length && <p>Kullanıcı bulunamadı.</p>}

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
                <img
                  src={p.mediaUrl}
                  alt="Gönderi"
                  loading="lazy"
                />
              )

            ) : (
              <div className="explore-text">{p.body}</div>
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
