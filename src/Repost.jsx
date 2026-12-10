
import React, {
  useEffect,
  useState
} from "react";

import "./SocialPlus.css";

export default function Repost({
  db,
  user,
  post,
  onRefresh,
  onSend
}) {

  const [open, setOpen] = useState(false);

  const [reposted, setReposted] =
    useState(false);

  const [count, setCount] =
    useState(0);

  const [busy, setBusy] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  const [storyOpen, setStoryOpen] =
    useState(false);

  const [caption, setCaption] =
    useState("");

  const [editing, setEditing] =
    useState(false);

  const [body, setBody] =
    useState(post.body || "");

  const isStory = post.kind === "story";

  const isOwner = post.user_id === user.id;

  useEffect(() => {

    let active = true;

    async function load() {

      if (isStory) return;

      const result = await db
        .from("social_reposts")
        .select("user_id")
        .eq("post_id", post.id);

      if (!active) return;

      if (result.error) {

        setNotice(result.error.message);

        return;

      }

      setCount(result.data.length);

      setReposted(
        result.data.some(
          r => r.user_id === user.id
        )
      );

    }

    load();

    return () => {
      active = false;
    };

  }, [db, user.id, post.id, isStory]);

  async function execute(fn) {

    if (busy) return;

    setBusy(true);
    setNotice("");

    try {

      await fn();

    } catch (e) {

      setNotice(
        e.message || "İşlem başarısız."
      );

    } finally {

      setBusy(false);

    }

  }

  async function toggleRepost() {

    await execute(async () => {

      if (reposted) {

        const result = await db
          .from("social_reposts")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", user.id);

        if (result.error) {
          throw result.error;
        }

        setReposted(false);
        setCount(n => Math.max(0, n - 1));

        setNotice(
          "Yeniden paylaşım kaldırıldı."
        );

      } else {

        const result = await db
          .from("social_reposts")
          .insert({
            user_id: user.id,
            post_id: post.id
          });

        if (result.error) {
          throw result.error;
        }

        setReposted(true);
        setCount(n => n + 1);

        setNotice(
          "Gönderi yeniden paylaşıldı."
        );

      }

      setOpen(false);

      await onRefresh?.();

    });

  }

  async function shareStory(e) {

    e.preventDefault();

    await execute(async () => {

      const result = await db
        .from("social_story_shares")
        .insert({

          user_id: user.id,

          post_id: post.id,

          caption: caption.trim()

        });

      if (result.error) {
        throw result.error;
      }

      setCaption("");
      setStoryOpen(false);
      setOpen(false);

      setNotice(
        "Hikâyende paylaşıldı."
      );

      await onRefresh?.();

    });

  }

  async function editPost(e) {

    e.preventDefault();

    await execute(async () => {

      const result = await db.rpc(
        "social_edit_post",
        {
          p_id: post.id,
          p_body: body.trim()
        }
      );

      if (result.error) {
        throw result.error;
      }

      setEditing(false);
      setOpen(false);

      setNotice("Gönderi güncellendi.");

      await onRefresh?.();

    });

  }

  const link =
    window.location.origin +
    "/?post=" +
    encodeURIComponent(post.id);

  async function copyLink() {

    try {

      await navigator.clipboard.writeText(link);

      setNotice(
        "Gönderi bağlantısı kopyalandı."
      );

      setOpen(false);

    } catch {

      setNotice(
        "Bağlantı kopyalanamadı: " + link
      );

    }

  }

  return (

    <div className="cs-plus">

      <button
        type="button"
        className={
          reposted
            ? "cs-plus-active"
            : "ghost"
        }
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
      >

        ↻ {isStory ? "Paylaş" : count}

      </button>

      {open && (

        <div className="cs-plus-menu">

          <h3>Paylaşım Seçenekleri</h3>

          {!isStory && (

            <button
              disabled={busy}
              onClick={toggleRepost}
            >

              ↻ {reposted
                ? "Repostu Kaldır"
                : "Yeniden Paylaş"}

            </button>

          )}

          <button
            className="ghost"
            onClick={() => {

              setStoryOpen(true);
              setOpen(false);

            }}
          >

            ＋ Hikâyene Ekle

          </button>

          {!isStory && (

            <button
              className="ghost"
              onClick={copyLink}
            >

              Bağlantıyı Kopyala

            </button>

          )}

          {!isStory && onSend && (

            <button
              className="ghost"
              onClick={() => {

                onSend(link);
                setOpen(false);

              }}
            >

              Mesajla Paylaş

            </button>

          )}

          {isOwner && !isStory && (

            <button
              className="ghost"
              onClick={() => {

                setBody(post.body || "");
                setEditing(true);
                setOpen(false);

              }}
            >

              Gönderiyi Düzenle

            </button>

          )}

          <button
            className="plain"
            onClick={() => setOpen(false)}
          >

            Kapat

          </button>

        </div>

      )}

      {storyOpen && (

        <div className="overlay">

          <section className="modal card cs-plus-modal">

            <h2>Hikâyende Paylaş</h2>

            <p>{post.body}</p>

            <form onSubmit={shareStory}>

              <textarea
                value={caption}
                maxLength={500}
                placeholder="Hikâyene açıklama ekle..."
                onChange={e =>
                  setCaption(e.target.value)
                }
              />

              <button disabled={busy}>

                {busy
                  ? "Paylaşılıyor..."
                  : "Hikâyende Paylaş"}

              </button>

              <button
                type="button"
                className="ghost"
                onClick={() =>
                  setStoryOpen(false)
                }
              >

                İptal

              </button>

            </form>

          </section>

        </div>

      )}

      {editing && (

        <div className="overlay">

          <section className="modal card cs-plus-modal">

            <h2>Gönderiyi Düzenle</h2>

            <form onSubmit={editPost}>

              <textarea
                value={body}
                maxLength={2000}
                onChange={e =>
                  setBody(e.target.value)
                }
              />

              <button disabled={busy}>

                Değişiklikleri Kaydet

              </button>

              <button
                type="button"
                className="ghost"
                onClick={() => setEditing(false)}
              >

                İptal

              </button>

            </form>

          </section>

        </div>

      )}

      {notice && (

        <small className="cs-plus-notice">

          {notice}

        </small>

      )}

    </div>

  );

}
