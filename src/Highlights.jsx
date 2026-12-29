import React, { useCallback, useEffect, useMemo, useState } from "react";

const mediaBucket = "social-media";

export default function Highlights({ db, userId, viewerId }) {
  const [highlights, setHighlights] = useState([]);
  const [stories, setStories] = useState([]);
  const [selected, setSelected] = useState([]);
  const [title, setTitle] = useState("");
  const [active, setActive] = useState(null);
  const [mediaUrl, setMediaUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const ownProfile = Boolean(userId && viewerId && userId === viewerId);

  const load = useCallback(async () => {
    if (!db || !userId) return;
    setLoading(true);
    setNotice("");
    try {
      const { data, error } = await db.from("social_highlights")
        .select("id,user_id,title,created_at,items:social_highlight_items(id,post_id,created_at,post:social_posts(id,user_id,body,media_path,media_type,created_at,kind))")
        .eq("user_id", userId).order("created_at", { ascending: true });
      if (error) throw error;
      setHighlights((data || []).map((item) => ({
        ...item,
        items: (item.items || []).filter((entry) => entry.post && entry.post.user_id === userId)
          .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      })));
    } catch (error) {
      console.error("CAN SOCIAL highlights:", error);
      setNotice("Öne çıkan hikâyeler yüklenemedi.");
    } finally { setLoading(false); }
  }, [db, userId]);

  const loadStories = useCallback(async () => {
    if (!db || !ownProfile) return;
    const { data, error } = await db.from("social_posts")
      .select("id,body,media_path,media_type,created_at,expires_at,kind")
      .eq("user_id", userId).eq("kind", "story").eq("audience", "everyone")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }).limit(50);
    if (error) {
      console.error("CAN SOCIAL highlight stories:", error);
      setNotice("Eklenebilecek hikâyeler alınamadı.");
      return;
    }
    setStories(data || []);
  }, [db, ownProfile, userId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadStories(); }, [loadStories]);

  const currentItems = useMemo(() => active?.items || [], [active]);
  const currentIndex = useMemo(() => currentItems.findIndex((item) => item.id === active?.itemId), [currentItems, active]);

  useEffect(() => {
    let cancelled = false;
    setMediaUrl("");
    const path = currentItems[currentIndex]?.post?.media_path;
    if (!path) return () => { cancelled = true; };
    db.storage.from(mediaBucket).createSignedUrl(path, 300).then(({ data, error }) => {
      if (!cancelled && !error) setMediaUrl(data?.signedUrl || "");
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [db, currentItems, currentIndex]);

  function openHighlight(highlight) {
    const first = highlight.items?.[0];
    if (first) setActive({ ...highlight, itemId: first.id });
  }
  function move(step) {
    if (!active || !currentItems.length) return;
    const next = Math.max(0, Math.min(currentItems.length - 1, currentIndex + step));
    setActive((value) => ({ ...value, itemId: currentItems[next].id }));
  }

  async function createHighlight(event) {
    event.preventDefault();
    if (!ownProfile || saving) return;
    const cleanTitle = title.trim().slice(0, 24);
    if (!cleanTitle) { setNotice("Öne çıkanlar için bir başlık yazın."); return; }
    if (!selected.length) { setNotice("En az bir aktif hikâye seçin."); return; }
    setSaving(true); setNotice("");
    let createdId = null;
    try {
      const { data: created, error: createError } = await db.from("social_highlights")
        .insert({ user_id: userId, title: cleanTitle }).select("id").single();
      if (createError) throw createError;
      createdId = created.id;
      const { error: itemError } = await db.from("social_highlight_items")
        .insert(selected.map((postId) => ({ highlight_id: createdId, post_id: postId })));
      if (itemError) throw itemError;
      setTitle(""); setSelected([]);
      await Promise.all([load(), loadStories()]);
      setNotice("Öne çıkan hikâye oluşturuldu.");
    } catch (error) {
      if (createdId) await db.from("social_highlights").delete().eq("id", createdId);
      console.error("CAN SOCIAL create highlight:", error);
      setNotice(error.message || "Öne çıkan hikâye oluşturulamadı.");
    } finally { setSaving(false); }
  }

  async function removeHighlight(id) {
    if (!ownProfile || saving || !window.confirm("Bu öne çıkan hikâyeyi silmek istiyor musunuz?")) return;
    setSaving(true); setNotice("");
    try {
      const { error } = await db.from("social_highlights").delete().eq("id", id).eq("user_id", userId);
      if (error) throw error;
      if (active?.id === id) setActive(null);
      await load(); setNotice("Öne çıkan hikâye silindi.");
    } catch (error) { setNotice(error.message || "Öne çıkan hikâye silinemedi."); }
    finally { setSaving(false); }
  }

  if (!db || !userId) return null;
  return (
    <section className="cs8-highlights" aria-label="Öne çıkan hikâyeler">
      <style>{`
        .cs8-highlights{margin:14px 0 20px;padding:14px;border:1px solid #29232a;border-radius:16px;background:#101014;color:#fff}
        .cs8-highlights-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
        .cs8-highlights h3{margin:0;color:#fff;font-size:15px}
        .cs8-highlight-list{display:flex;gap:14px;overflow-x:auto;padding:4px 2px 10px}
        .cs8-highlight-wrap{flex:0 0 76px;width:76px;text-align:center}\n        .cs8-highlight{display:block;width:76px;border:0;background:transparent;color:#eee;cursor:pointer;text-align:center;padding:0}
        .cs8-highlight-ring{width:68px;height:68px;margin:0 auto 6px;padding:3px;border-radius:50%;background:linear-gradient(135deg,#ff3333,#7c1010,#f3b64a)}
        .cs8-highlight-inner{width:100%;height:100%;display:grid;place-items:center;border:3px solid #101014;border-radius:50%;background:#242027;font-size:22px;overflow:hidden}
        .cs8-highlight small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px}
        .cs8-highlight-delete{margin-top:3px;border:0;background:transparent;color:#ff8888;font-size:10px;cursor:pointer}\n        .cs8-highlight-add{border:1px dashed #a83232;background:#211416;color:#ffbcbc;border-radius:12px;padding:9px 12px;font-weight:700;cursor:pointer}
        .cs8-highlight-form{display:grid;gap:9px;margin-top:10px;padding:12px;border-radius:12px;background:#19171c}
        .cs8-highlight-form input[type=text]{width:100%;min-width:0;padding:10px;border-radius:9px;border:1px solid #46404a;background:#0d0d11;color:white}
        .cs8-highlight-stories{display:flex;gap:8px;overflow:auto}
        .cs8-highlight-story{min-width:110px;max-width:140px;padding:8px;border:1px solid #40343a;border-radius:10px;background:#211b20;color:white;text-align:left;font-size:12px}
        .cs8-highlight-actions{display:flex;gap:8px;flex-wrap:wrap}
        .cs8-highlight-actions button{border:1px solid #8f3030;border-radius:9px;background:#641818;color:#fff;padding:9px 12px;cursor:pointer}
        .cs8-highlight-notice{font-size:12px;color:#ffc4c4;margin:8px 0 0}
        .cs8-highlight-viewer{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#000e;padding:16px}
        .cs8-highlight-viewer-card{position:relative;width:min(440px,100%);height:min(780px,88vh);display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;border:1px solid #533;border-radius:18px;background:#09090d;color:#fff}
        .cs8-highlight-viewer-media{position:absolute;inset:0;display:grid;place-items:center;background:#09090d}
        .cs8-highlight-viewer-media img,.cs8-highlight-viewer-media video{width:100%;height:100%;object-fit:contain}
        .cs8-highlight-viewer-top,.cs8-highlight-viewer-bottom{position:relative;z-index:1;padding:14px;background:linear-gradient(#0009,transparent)}
        .cs8-highlight-viewer-bottom{background:linear-gradient(transparent,#000b)}
        .cs8-highlight-viewer-nav{display:flex;justify-content:space-between;gap:12px}
        .cs8-highlight-viewer button{border:1px solid #ffffff66;border-radius:9px;background:#170f12dd;color:#fff;padding:8px 12px;cursor:pointer}
        @media(prefers-reduced-motion:reduce){.cs8-highlights *{scroll-behavior:auto!important;transition:none!important}}
      `}</style>
      <div className="cs8-highlights-head">
        <h3>Öne Çıkanlar</h3>
        {ownProfile && <button className="cs8-highlight-add" type="button" onClick={() => { setNotice(""); loadStories(); document.getElementById("cs8-highlight-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }}>＋ Yeni ekle</button>}
      </div>
      {loading ? <p className="muted">Yükleniyor…</p> : (
        <div className="cs8-highlight-list">
          {highlights.map((item) => (
            <div className="cs8-highlight-wrap" key={item.id}>
              <button className="cs8-highlight" type="button" onClick={() => openHighlight(item)} title={item.title}>
                <span className="cs8-highlight-ring"><span className="cs8-highlight-inner">✦</span></span>
                <small>{item.title}</small>
              </button>
              {ownProfile && <button className="cs8-highlight-delete" type="button" disabled={saving} onClick={() => removeHighlight(item.id)} aria-label={item.title + " sil"}>Sil</button>}
            </div>
          ))}
          {!highlights.length && <p className="muted">Henüz öne çıkan hikâye yok.</p>}
        </div>
      )}
      {ownProfile && (
        <form id="cs8-highlight-form" className="cs8-highlight-form" onSubmit={createHighlight}>
          <strong style={{fontSize:13}}>Hikâyelerinden öne çıkan oluştur</strong>
          <input type="text" maxLength={24} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Başlık (örn. Seyahat)" aria-label="Öne çıkan başlığı" />
          <div className="cs8-highlight-stories">
            {stories.map((story) => (
              <label className="cs8-highlight-story" key={story.id}>
                <input type="checkbox" checked={selected.includes(story.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, story.id] : current.filter((id) => id !== story.id))} />
                <span>{story.media_type === "video" ? " 🎬 Video" : " 📷 Fotoğraf"}</span>
                <span style={{display:"block",marginTop:5,overflow:"hidden",textOverflow:"ellipsis"}}>{story.body || "Hikâye"}</span>
              </label>
            ))}
            {!stories.length && <small className="muted">Eklenebilecek aktif hikâye bulunamadı.</small>}
          </div>
          <div className="cs8-highlight-actions">
            <button type="submit" disabled={saving || !stories.length}>{saving ? "Kaydediliyor…" : "Öne Çıkanı Oluştur"}</button>
            <button type="button" disabled={saving} onClick={() => { setTitle(""); setSelected([]); }}>Temizle</button>
          </div>
        </form>
      )}
      {notice && <p className="cs8-highlight-notice" role="status">{notice}</p>}
      {active && (
        <div className="cs8-highlight-viewer" role="dialog" aria-modal="true" aria-label={active.title} onClick={() => setActive(null)}>
          <div className="cs8-highlight-viewer-card" onClick={(event) => event.stopPropagation()}>
            <div className="cs8-highlight-viewer-media">
              {mediaUrl && currentItems[currentIndex]?.post?.media_type === "video" ? <video src={mediaUrl} controls autoPlay playsInline />
                : mediaUrl ? <img src={mediaUrl} alt={active.title} />
                : <p>{currentItems[currentIndex]?.post?.body || "Hikâye medyası bulunamadı."}</p>}
            </div>
            <div className="cs8-highlight-viewer-top">
              <strong>{active.title}</strong>
              <button type="button" style={{float:"right"}} onClick={() => setActive(null)}>Kapat ✕</button>
            </div>
            <div className="cs8-highlight-viewer-bottom">
              <p>{currentItems[currentIndex]?.post?.body || ""}</p>
              <div className="cs8-highlight-viewer-nav">
                <button type="button" disabled={currentIndex <= 0} onClick={() => move(-1)}>Önceki</button>
                <small>{currentIndex + 1} / {currentItems.length}</small>
                <button type="button" disabled={currentIndex >= currentItems.length - 1} onClick={() => move(1)}>Sonraki</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function AddToHighlight(props) {
  return <Highlights {...props} />;
}
