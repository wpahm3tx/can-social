
import React, { useState, useEffect } from "react";

const labels = {
  like: "gönderini beğendi.",
  comment: "gönderine yorum yaptı.",
  follow: "seni takip etmeye başladı.",
  tag: "seni bir gönderide etiketledi.",
  story_tag: "seni hikâyesinde etiketledi.",
  repost: "gönderini yeniden paylaştı.",
  live: "canlı yayın başlattı."
};

const symbols = {
  like: "♥",
  comment: "✉",
  follow: "+",
  tag: "@",
  story_tag: "@",
  repost: "↻",
  live: "●"
};

export default function Notifications({
  db,
  user,
  logo,
  onProfile,
  onPost,
  onStory,
  onShareStory
}) {

  const [rows, setRows] = useState([]);
  const [people, setPeople] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {

        const result = await db
          .from("social_notifications")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(100);

        if (result.error) throw result.error;
        if (!active) return;

        const data = result.data || [];
        setRows(data);

        const ids = [...new Set(
          data.map(n => n.actor_id).filter(Boolean)
        )];

        if (ids.length) {
          const p = await db.from("profiles")
            .select("id,username,avatar_url")
            .in("id", ids);

          if (p.error) throw p.error;

          if (active) {
            setPeople(Object.fromEntries(
              (p.data || []).map(item => [item.id, item])
            ));
          }
        }

      } catch (e) {
        if (active) setError(e.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    const channel = db.channel(
      "notifications-" + user.id
    ).on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "social_notifications",
        filter: "user_id=eq." + user.id
      },
      load
    ).subscribe();

    const timer = setInterval(load, 15000);

    return () => {
      active = false;
      clearInterval(timer);
      db.removeChannel(channel);
    };

  }, [db, user.id]);

  async function markRead(id) {

    const date = new Date().toISOString();

    let query = db
      .from("social_notifications")
      .update({ read_at: date })
      .eq("user_id", user.id);

    if (id) {
      query = query.eq("id", id);
    } else {
      query = query.is("read_at", null);
    }

    const result = await query;

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setRows(old => old.map(n =>
      !id || n.id === id
        ? { ...n, read_at: date }
        : n
    ));
  }

  async function open(n) {

    await markRead(n.id);

    if (n.kind === "story_tag" && n.post_id) {

      onStory?.(n.post_id);

    } else if (n.post_id) {

      onPost?.(n.post_id);

    } else if (n.actor_id) {

      onProfile?.(n.actor_id);

    }
  }

  async function remove(id) {

    const result = await db
      .from("social_notifications")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setRows(old => old.filter(n => n.id !== id));
  }

  return (
    <section className="card">

      <span className="eyebrow">
        CAN SOCIAL NOTIFICATION CENTER
      </span>

      <div className="heading">
        <h2>Bildirimler</h2>

        <button
          className="ghost"
          onClick={() => markRead()}
        >
          Tümünü Okundu İşaretle
        </button>
      </div>

      {error && <p className="message">{error}</p>}

      {loading && <p>Bildirimler yükleniyor...</p>}

      {!loading && !rows.length && (
        <p>Henüz bildirimin yok.</p>
      )}

      {rows.map(n => {

        const p = people[n.actor_id];

        return (
          <article
            key={n.id}
            className="card"
            style={{
              borderColor: n.read_at
                ? "#32232e"
                : "#ff1744"
            }}
          >

            <div className="post-header">

              <img
                className="avatar"
                width="48"
                height="48"
                src={p?.avatar_url || logo}
                alt=""
              />

              <div className="grow">

                <button
                  className="plain"
                  onClick={() => open(n)}
                >
                  <strong>
                    @{p?.username || "kullanici"}
                  </strong>
                </button>

                <p>
                  {symbols[n.kind] || "●"}{" "}
                  {labels[n.kind] || "Yeni bildirim."}
                </p>

                <small>
                  {new Date(n.created_at)
                    .toLocaleString("tr-TR")}
                </small>

              </div>

              <button
                className="plain"
                onClick={() => remove(n.id)}
              >
                ×
              </button>

            </div>

            {n.kind === "story_tag" &&
              n.post_id &&
              onShareStory && (
                <button
                  onClick={() => onShareStory(n.post_id)}
                >
                  + Hikâyene Ekle
                </button>
            )}

            <button
              className="ghost"
              onClick={() => open(n)}
            >
              Görüntüle
            </button>

          </article>
        );
      })}

    </section>
  );
}
