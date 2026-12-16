import RoleBadge from "./RoleBadge.jsx";

import React, {
  useEffect,
  useState,
  useRef
} from "react";

import "./Messages.css";

export default function Messages({
  db,
  user,
  logo,
  profiles = [],
  onClose
}) {

  const [users, setUsers] = useState([]);
  const [target, setTarget] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState(false);

  const bottomRef = useRef(null);
  const userId = user?.id;
  const targetId = target?.id;

  // KULLANICILARI YUKLE

  useEffect(() => {

    if (!db || !userId) return;

    let cancelled = false;

    async function loadUsers() {

      try {

        const result = await db
          .from("profiles")
          .select("id,username,avatar_url")
          .neq("id", userId)
          .order("username")
          .limit(500);

        if (result.error) {
          throw result.error;
        }

        if (!cancelled) {
          setUsers(result.data || []);
        }

      } catch (e) {

        if (!cancelled) {
          setError(e.message);
        }

      }

    }

    loadUsers();

    return () => {
      cancelled = true;
    };

  }, [db, userId]);


  // MESAJLARI YUKLE

  async function loadMessages(
    receiver = targetId,
    cancelled = () => false
  ) {

    if (!userId || !receiver) return;

    const result = await db

      .from("social_messages")

      .select(
        "id,sender_id,receiver_id,message,created_at,read_at"
      )

      .or(
        `and(sender_id.eq.${userId},receiver_id.eq.${receiver}),` +
        `and(sender_id.eq.${receiver},receiver_id.eq.${userId})`
      )

      .order("created_at", {
        ascending: false
      })

      .limit(300);

    if (cancelled()) return;

    if (result.error) {

      setError(result.error.message);

      return;

    }

    setMessages(
      [...(result.data || [])].reverse()
    );

    // GELEN MESAJLARI OKUNDU ISARETLE

    const readResult = await db

      .from("social_messages")

      .update({
        read_at: new Date().toISOString()
      })

      .eq("sender_id", receiver)

      .eq("receiver_id", userId)

      .is("read_at", null);

    if (readResult.error) {

      console.warn(
        "Okundu bilgisi güncellenemedi:",
        readResult.error.message
      );

    }

  }


  // SOHBET YENILEME

  useEffect(() => {

    setMessages([]);
    setError("");
    setOnline(false);

    if (!targetId || !userId) return;

    let cancelled = false;
    let refreshing = false;

    async function refresh() {

      if (refreshing || cancelled) return;

      refreshing = true;

      try {

        await loadMessages(
          targetId,
          () => cancelled
        );

        const result = await db.rpc(
          "social_online_status",
          {
            p_user: targetId
          }
        );

        if (!cancelled) {

          setOnline(
            !result.error &&
            result.data === true
          );

        }

      } catch (e) {

        if (!cancelled) {
          setError(e.message);
        }

      } finally {

        refreshing = false;

        if (!cancelled) {
          setLoading(false);
        }

      }

    }

    setLoading(true);

    refresh();

    const timer = setInterval(
      refresh,
      5000
    );

    return () => {

      cancelled = true;

      clearInterval(timer);

    };

  }, [db, userId, targetId]);


  // SON MESAJDA EKRANI KAYDIR

  useEffect(() => {

    bottomRef.current?.scrollIntoView({
      behavior: "smooth"
    });

  }, [
    targetId,
    messages.length,
    messages[messages.length - 1]?.id
  ]);


  // MESAJ GONDER

  async function sendMessage(e) {

    e.preventDefault();

    const messageText = text.trim();

    if (
      busy ||
      !userId ||
      !targetId ||
      !messageText
    ) return;

    if (messageText.length > 1000) {

      setError(
        "Mesaj en fazla 1000 karakter olabilir."
      );

      return;

    }

    setBusy(true);
    setError("");

    try {

      const blocked = await db.rpc(

        "social_block_exists",

        {
          p_user: targetId
        }

      );

      if (blocked.error) {
        throw blocked.error;
      }

      if (blocked.data === true) {

        throw new Error(
          "Bu kullanıcıya mesaj gönderemezsin."
        );

      }

      // VERITABANINDAKI DOGRU SUTUN:
      // message

      const result = await db

        .from("social_messages")

        .insert({

          sender_id: userId,

          receiver_id: targetId,

          message: messageText

        });

      if (result.error) {
        throw result.error;
      }

      setText("");

      await loadMessages(targetId);

    } catch (e) {

      setError(
        e.message ||
        "Mesaj gönderilemedi."
      );

    } finally {

      setBusy(false);

    }

  }


  function formatTime(value) {

    if (!value) return "";

    return new Date(value)
      .toLocaleTimeString(
        "tr-TR",
        {
          hour: "2-digit",
          minute: "2-digit"
        }
      );

  }


  const filtered = users.filter(item =>

    (item.username || "")

      .toLocaleLowerCase("tr")

      .includes(
        search.toLocaleLowerCase("tr")
      )

  );


  if (!userId) {

    return (
      <section className="cs-chat-empty">
        Mesajlaşmak için giriş yapmalısın.
      </section>
    );

  }


  return (

    <section className="cs-messages">

      {/* KULLANICI LISTESI */}

      <aside className="cs-message-sidebar">

        <header className="cs-message-title">

          <h2>Mesajlar</h2>

          {onClose && (

            <button
              type="button"
              onClick={onClose}
            >
              ✕
            </button>

          )}

        </header>

        <input

          className="cs-message-search"

          placeholder="Kullanıcı ara..."

          value={search}

          onChange={e =>
            setSearch(e.target.value)
          }

        />

        <div className="cs-message-users">

          {!filtered.length && (

            <p>Kullanıcı bulunamadı.</p>

          )}

          {filtered.map(item => (

            <button

              type="button"

              key={item.id}

              disabled={busy}

              className={
                "cs-message-user " +
                (
                  targetId === item.id
                    ? "selected"
                    : ""
                )
              }

              onClick={() => {

                setTarget(item);
                setText("");
                setError("");

              }}

            >

              {item.avatar_url || logo ? (

                <img
                  src={item.avatar_url || logo}
                  alt=""
                />

              ) : (

                <span className="cs-avatar-placeholder">
                  👤
                </span>

              )}

              <strong>

                @{item.username || "kullanici"} <RoleBadge userId={item.id}/>

              </strong>

            </button>

          ))}

        </div>

      </aside>


      {/* SOHBET ALANI */}

      <main className="cs-chat-main">

        {!target ? (

          <div className="cs-chat-empty">

            <span>💬</span>

            <h2>CAN SOCIAL MESSAGES</h2>

            <p>
              Mesajlaşmak için bir kullanıcı seç.
            </p>

          </div>

        ) : (

          <>

            <header className="cs-chat-header">

              {target.avatar_url || logo ? (

                <img
                  src={target.avatar_url || logo}
                  alt=""
                />

              ) : (

                <span className="cs-avatar-placeholder">
                  👤
                </span>

              )}

              <div>

                <strong>
                  @{target.username} <RoleBadge userId={target.id}/>
                </strong>

                <small>

                  {online
                    ? "🟢 Çevrimiçi"
                    : "Durum bilinmiyor"}

                </small>

              </div>

              <button

                type="button"

                disabled={busy}

                onClick={() => setTarget(null)}

              >

                Geri

              </button>

            </header>


            <div className="cs-chat-body">

              {loading && (

                <p>Mesajlar yükleniyor...</p>

              )}

              {!loading && !messages.length && (

                <div className="cs-chat-empty">

                  Henüz mesaj yok.

                  İlk mesajını gönder.

                </div>

              )}

              {messages.map(item => {

                const mine =
                  item.sender_id === userId;

                return (

                  <div

                    key={item.id}

                    className={
                      "cs-chat-bubble " +
                      (mine ? "mine" : "other")
                    }

                  >

                    <div className="cs-chat-text">

                      {item.message}

                    </div>

                    <small>

                      {formatTime(item.created_at)}

                      {mine && (
                        item.read_at
                          ? " · ✓✓"
                          : " · ✓"
                      )}

                    </small>

                  </div>

                );

              })}

              <div ref={bottomRef} />

            </div>


            <form

              className="cs-chat-composer"

              onSubmit={sendMessage}

            >

              <input

                value={text}

                maxLength={1000}

                placeholder="Bir mesaj yaz..."

                onChange={e =>
                  setText(e.target.value)
                }

              />

              <button

                type="submit"

                disabled={
                  busy ||
                  !text.trim()
                }

              >

                {busy
                  ? "..."
                  : "Gönder ➤"}

              </button>

            </form>

          </>

        )}

        {error && (

          <div className="cs-message-error">

            {error}

            <button
              type="button"
              onClick={() => setError("")}
            >
              ✕
            </button>

          </div>

        )}

      </main>

    </section>

  );

}
