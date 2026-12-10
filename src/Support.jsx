
import React, {
  useEffect,
  useState
} from "react";

import WhatsApp from "./WhatsApp.jsx";
import "./V7.css";

export default function Support({
  db,
  user,
  admin = false
}) {

  const [tickets, setTickets] = useState([]);
  const [replies, setReplies] = useState([]);
  const [selected, setSelected] = useState(null);
  const [subject, setSubject] = useState("");
  const [category, setCategory] =
    useState("general");

  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {

    let query = db
      .from("social_support_tickets")
      .select("*")
      .order("updated_at", {
        ascending: false
      });

    if (!admin) {
      query = query.eq("user_id", user.id);
    }

    const result = await query;

    if (result.error) {
      setNotice(result.error.message);
      return;
    }

    setTickets(result.data || []);
  }

  useEffect(() => {
    load();
  }, [db, user.id, admin]);

  async function create(e) {

    e.preventDefault();

    if (busy) return;

    setBusy(true);

    try {

      const result = await db
        .from("social_support_tickets")
        .insert({
          user_id: user.id,
          subject: subject.trim(),
          category,
          message: message.trim()
        });

      if (result.error) {
        throw result.error;
      }

      setSubject("");
      setMessage("");

      setNotice(
        "Destek talebin oluşturuldu."
      );

      await load();

    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }
  }

  async function open(ticket) {

    setSelected(ticket);

    const result = await db
      .from("social_support_replies")
      .select("*")
      .eq("ticket_id", ticket.id)
      .order("created_at");

    if (result.error) {
      setNotice(result.error.message);
      return;
    }

    setReplies(result.data || []);
  }

  async function sendReply() {

    if (!selected || !reply.trim()) return;

    const result = await db
      .from("social_support_replies")
      .insert({
        ticket_id: selected.id,
        sender_id: user.id,
        message: reply.trim()
      });

    if (result.error) {
      setNotice(result.error.message);
      return;
    }

    setReply("");

    await open(selected);
  }

  async function changeStatus(status) {

    if (!admin || !selected) return;

    const result = await db.rpc(
      "social_support_status",
      {
        p_ticket: selected.id,
        p_status: status
      }
    );

    if (result.error) {
      setNotice(result.error.message);
      return;
    }

    setSelected(old => ({
      ...old,
      status
    }));

    await load();
  }

  const labels = {
    open: "Açık",
    pending: "İnceleniyor",
    closed: "Kapalı"
  };

  return (

    <section className="cs7-support">

      <h1>CAN SOCIAL DESTEK MERKEZİ</h1>

      {notice && (

        <p className="message">{notice}</p>

      )}

      {!admin && <WhatsApp />}

      {!admin && (

        <form
          className="card cs7-settings"
          onSubmit={create}
        >

          <h2>Yeni Destek Talebi</h2>

          <input
            value={subject}
            minLength={3}
            maxLength={120}
            placeholder="Talep konusu"
            required
            onChange={e =>
              setSubject(e.target.value)
            }
          />

          <select
            value={category}
            onChange={e =>
              setCategory(e.target.value)
            }
          >

            <option value="general">
              Genel
            </option>

            <option value="account">
              Hesap Sorunu
            </option>

            <option value="security">
              Güvenlik
            </option>

            <option value="technical">
              Teknik Sorun
            </option>

            <option value="report">
              Şikâyet
            </option>

            <option value="suggestion">
              Öneri
            </option>

          </select>

          <textarea
            value={message}
            minLength={5}
            maxLength={5000}
            required
            placeholder="Sorununu açıkla..."
            onChange={e =>
              setMessage(e.target.value)
            }
          />

          <button disabled={busy}>

            Destek Talebi Oluştur

          </button>

        </form>

      )}

      <h2>
        {admin ? "Destek Talepleri" : "Taleplerim"}
      </h2>

      {tickets.map(t => (

        <article
          key={t.id}
          className="cs7-support-ticket"
        >

          <h3>{t.subject}</h3>

          <p className={
            "cs7-support-" + t.status
          }>

            {labels[t.status]}

          </p>

          <small>
            {new Date(t.created_at)
              .toLocaleString("tr-TR")}
          </small>

          <button onClick={() => open(t)}>

            Talebi Görüntüle

          </button>

        </article>

      ))}

      {selected && (

        <section className="card cs7-settings">

          <h2>{selected.subject}</h2>

          <p>{selected.message}</p>

          {replies.map(r => (

            <div
              className="cs7-support-ticket"
              key={r.id}
            >

              <strong>
                {r.sender_id === user.id
                  ? "Sen"
                  : "Diğer katılımcı"}
              </strong>

              <p>{r.message}</p>

            </div>

          ))}

          {selected.status !== "closed" && (

            <>

              <textarea
                value={reply}
                maxLength={5000}
                placeholder="Yanıt yaz..."
                onChange={e =>
                  setReply(e.target.value)
                }
              />

              <button onClick={sendReply}>

                Yanıt Gönder

              </button>

            </>

          )}

          {admin && (

            <div className="actions">

              <button onClick={() =>
                changeStatus("open")
              }>

                Aç

              </button>

              <button onClick={() =>
                changeStatus("pending")
              }>

                İncelemeye Al

              </button>

              <button onClick={() =>
                changeStatus("closed")
              }>

                Kapat

              </button>

            </div>

          )}

          <button
            className="ghost"
            onClick={() => setSelected(null)}
          >

            Geri Dön

          </button>

        </section>

      )}

    </section>

  );
}
