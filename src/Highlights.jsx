import React, {
  useState,
  useEffect
} from "react";

import "./V8.css";

export default function Highlights({
  db,
  user,
  profile,
  renderMedia
}) {

  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const own = profile?.id === user?.id;

  async function load() {

    setLoading(true);

    const { data, error } = await db
      .from("social_highlights")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", {
        ascending: false
      });

    if (error) {
      setNotice(error.message);
    } else {
      setGroups(data || []);
    }

    setLoading(false);

  }

  useEffect(() => {

    setSelected(null);
    setItems([]);
    setNotice("");

    if (profile?.id) load();

  }, [db, profile?.id]);

  async function openGroup(group) {

    const { data, error } = await db
      .from("social_highlight_items")
      .select("id,post:social_posts(*)")
      .eq("highlight_id", group.id)
      .order("created_at");

    if (error) {

      setNotice(error.message);
      return;

    }

    setItems(
      (data || []).filter(item => item.post)
    );

    setSelected(group);

  }

  async function removeGroup(group) {

    if (!own) return;

    if (!window.confirm(
      "Öne çıkan hikâye silinsin mi?"
    )) return;

    const { error } = await db
      .from("social_highlights")
      .delete()
      .eq("id", group.id)
      .eq("user_id", user.id);

    if (error) {

      setNotice(error.message);
      return;

    }

    setSelected(null);

    load();

  }

  async function removeItem(item) {

    if (!own) return;

    const { error } = await db
      .from("social_highlight_items")
      .delete()
      .eq("id", item.id);

    if (error) {

      setNotice(error.message);
      return;

    }

    openGroup(selected);

  }

  return (

    <section className="card cs-v8-highlights">

      <h3>ÖNE ÇIKAN HİKÂYELER</h3>

      {loading && <p>Yükleniyor...</p>}

      <div className="cs-v8-highlight-list">

        {groups.map(group => (

          <div key={group.id}>

            <button
              className="cs-v8-highlight-circle"
              onClick={() => openGroup(group)}
            >

              ★

            </button>

            <strong>{group.title}</strong>

            {own && (

              <button
                className="ghost"
                onClick={() => removeGroup(group)}
              >

                Sil

              </button>

            )}

          </div>

        ))}

      </div>

      {!loading && !groups.length && (

        <p>Henüz öne çıkan hikâye yok.</p>

      )}

      {selected && (

        <div
          className="modal-backdrop"
          onClick={() => setSelected(null)}
        >

          <section
            className="story-modal"
            onClick={e => e.stopPropagation()}
          >

            <button
              className="ghost"
              onClick={() => setSelected(null)}
            >

              ✕ Kapat

            </button>

            <h2>{selected.title}</h2>

            {!items.length && (

              <p>Görüntülenebilir hikâye yok.</p>

            )}

            {items.map(item => (

              <div key={item.id}>

                {renderMedia?.(item.post)}

                <p>{item.post.body}</p>

                {own && (

                  <button
                    className="ghost"
                    onClick={() => removeItem(item)}
                  >

                    Öne Çıkanlardan Kaldır

                  </button>

                )}

              </div>

            ))}

          </section>

        </div>

      )}

      {notice && (

        <p role="status">{notice}</p>

      )}

    </section>

  );

}

export function AddToHighlight({
  db,
  user,
  story
}) {

  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState("");
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const allowed =
    story?.user_id === user?.id &&
    story?.kind === "story" &&
    story?.audience === "everyone";

  async function loadGroups() {

    const { data, error } = await db
      .from("social_highlights")
      .select("*")
      .eq("user_id", user.id);

    if (error) {

      setNotice(error.message);
      return;

    }

    setGroups(data || []);

  }

  async function add() {

    if (busy || !allowed) return;

    setBusy(true);
    setNotice("");

    let createdId = null;

    try {

      let highlightId = selected;

      if (!highlightId) {

        const name = title.trim();

        if (!name || name.length > 50) {

          throw new Error(
            "1-50 karakter arasında başlık yaz."
          );

        }

        const { data, error } = await db
          .from("social_highlights")
          .insert({
            user_id: user.id,
            title: name
          })
          .select()
          .single();

        if (error) throw error;

        highlightId = data.id;

        createdId = data.id;

      }

      const { error } = await db
        .from("social_highlight_items")
        .insert({
          highlight_id: highlightId,
          post_id: story.id
        });

      if (error) throw error;

      setNotice("Öne çıkanlara eklendi.");

      setTitle("");
      setSelected("");
      setOpen(false);

      loadGroups();

    } catch (error) {

      if (createdId) {

        await db
          .from("social_highlights")
          .delete()
          .eq("id", createdId)
          .eq("user_id", user.id);

      }

      setNotice(error.message);

    } finally {

      setBusy(false);

    }

  }

  if (!allowed) return null;

  return (

    <div className="cs-v8-highlight-add">

      <button
        onClick={() => {

          setOpen(!open);

          if (!open) loadGroups();

        }}
      >

        ★ Öne Çıkanlara Ekle

      </button>

      {open && (

        <div>

          <select
            value={selected}
            onChange={e =>
              setSelected(e.target.value)
            }
          >

            <option value="">
              Yeni Öne Çıkan Oluştur
            </option>

            {groups.map(group => (

              <option
                key={group.id}
                value={group.id}
              >

                {group.title}

              </option>

            ))}

          </select>

          {!selected && (

            <input
              value={title}
              maxLength={50}
              placeholder="Öne çıkan başlığı"
              onChange={e =>
                setTitle(e.target.value)
              }
            />

          )}

          <button
            disabled={busy}
            onClick={add}
          >

            {busy
              ? "Kaydediliyor..."
              : "Kaydet"}

          </button>

        </div>

      )}

      {notice && <p>{notice}</p>}

    </div>

  );

}
