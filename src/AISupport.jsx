
import React, {
  useEffect,
  useState,
  useRef
} from "react";

import "./AISupport.css";

// ==========================================
// CAN SOCIAL AI SUPPORT V1.0
// CAN SOCIAL V7.0
// POWERED BY OPENAI
// CAN SOFTWARE OFFICIAL
// ==========================================

const SUGGESTIONS = [

  {
    icon: "👤",
    title: "Hesap İşlemleri",
    message: "CAN SOCIAL hesap ayarlarını nasıl düzenleyebilirim?"
  },

  {
    icon: "💬",
    title: "Mesajlaşma",
    message: "CAN SOCIAL mesajlaşma sistemi nasıl çalışıyor?"
  },

  {
    icon: "🔴",
    title: "Canlı Yayın",
    message: "CAN SOCIAL üzerinden nasıl canlı yayın açabilirim?"
  },

  {
    icon: "🛡️",
    title: "Gizlilik ve KVKK",
    message: "Gizlilik ayarlarımı ve KVKK haklarımı nasıl yönetebilirim?"
  },

  {
    icon: "🎵",
    title: "Müzik Sistemi",
    message: "Gönderilerime nasıl müzik ekleyebilirim?"
  },

  {
    icon: "🚀",
    title: "Yeni Güncellemeler",
    message: "CAN SOCIAL yeni sürümlerinde hangi özellikler planlanıyor?"
  }

];


// ==========================================
// SUPABASE HATA KONTROLU
// ==========================================

function check(result) {

  if (result.error) {
    throw result.error;
  }

  return result.data;

}


function formatDate(value) {

  if (!value) return "";

  return new Date(value).toLocaleString("tr-TR", {

    day: "2-digit",

    month: "2-digit",

    hour: "2-digit",

    minute: "2-digit"

  });

}


// ==========================================
// ANA YAPAY ZEKA BILESENI
// ==========================================

export default function AISupport({

  db,

  user,

  logo,

  onClose,

  onLegal

}) {

  const [conversations, setConversations] =
    useState([]);

  const [conversationId, setConversationId] =
    useState(null);

  const [messages, setMessages] =
    useState([]);

  const [input, setInput] =
    useState("");

  const [status, setStatus] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [historyLoading, setHistoryLoading] =
    useState(false);

  const [sending, setSending] =
    useState(false);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const [supportOpen, setSupportOpen] =
    useState(false);

  const [supportSubject, setSupportSubject] =
    useState("");

  const [supportMessage, setSupportMessage] =
    useState("");

  const [supportBusy, setSupportBusy] =
    useState(false);

  const [supportConfirm, setSupportConfirm] =
    useState(false);

  const [privacyAccepted, setPrivacyAccepted] =
    useState(false);

  const [copied, setCopied] =
    useState(null);

  const bottomRef = useRef(null);

  const inputRef = useRef(null);

  const sendingRef = useRef(false);

  const supportBusyRef = useRef(false);

  const historyRequest = useRef(0);

  const mountedRef = useRef(false);

  const userId = user?.id;


  // ========================================
  // AI DURUMUNU YUKLE
  // ========================================

  async function loadStatus() {

    const result = await db.rpc(
      "social_ai_status"
    );

    const data = check(result);

    if (mountedRef.current) {

      setStatus(data);

    }

    return data;

  }


  // ========================================
  // SOHBET GECMISINI YUKLE
  // ========================================

  async function loadConversations() {

    if (!userId) return [];

    const result = await db

      .from("social_ai_conversations")

      .select("id,title,created_at")

      .eq("user_id", userId)

      .order("created_at", {
        ascending: false
      })

      .limit(100);

    const data = check(result) || [];

    if (mountedRef.current) {

      setConversations(data);

    }

    return data;

  }


  // ========================================
  // ILK ACILIS
  // ========================================

  useEffect(() => {

    mountedRef.current = true;

    let active = true;

    setLoading(true);

    setError("");

    setStatus(null);

    setMessages([]);

    setConversationId(null);

    setPrivacyAccepted(false);

    async function initialize() {

      if (!userId) {

        setLoading(false);

        return;

      }

      try {

        await Promise.all([

          loadStatus(),

          loadConversations()

        ]);

      } catch (e) {

        if (active) {

          setError(
            e.message ||
            "Yapay zekâ bilgileri yüklenemedi."
          );

        }

      } finally {

        if (active) {

          setLoading(false);

        }

      }

    }

    initialize();

    return () => {

      active = false;

      mountedRef.current = false;

      historyRequest.current += 1;

    };

  }, [db, userId]);


  // ========================================
  // OTOMATIK ASAGI KAYDIRMA
  // ========================================

  useEffect(() => {

    bottomRef.current?.scrollIntoView({

      behavior: "smooth",

      block: "end"

    });

  }, [messages, sending]);


  // ========================================
  // AI DURUMUNU YENILE
  // ========================================

  async function refreshStatus() {

    try {

      await loadStatus();

      setError("");

    } catch (e) {

      setError(e.message);

    }

  }


  // ========================================
  // SOHBET AC
  // ========================================

  async function openConversation(id) {

    if (sendingRef.current) return;

    const requestId =
      ++historyRequest.current;

    setConversationId(id);

    setHistoryLoading(true);

    setMessages([]);

    setError("");

    setNotice("");

    setInput("");

    setSidebarOpen(false);

    try {

      const result = await db

        .from("social_ai_messages")

        .select("id,role,content,created_at")

        .eq("conversation_id", id)

        .eq("user_id", userId)

        .order("created_at", {
          ascending: false
        })

        .limit(200);

      const data = check(result) || [];

      if (

        mountedRef.current &&

        historyRequest.current === requestId

      ) {

        setMessages([...data].reverse());

      }

    } catch (e) {

      if (

        mountedRef.current &&

        historyRequest.current === requestId

      ) {

        setError(e.message);

      }

    } finally {

      if (

        mountedRef.current &&

        historyRequest.current === requestId

      ) {

        setHistoryLoading(false);

      }

    }

  }


  // ========================================
  // YENI SOHBET
  // ========================================

  function newConversation() {

    if (sendingRef.current) return;

    historyRequest.current += 1;

    setConversationId(null);

    setMessages([]);

    setInput("");

    setError("");

    setNotice("");

    setHistoryLoading(false);

    setSidebarOpen(false);

    inputRef.current?.focus();

  }


  // ========================================
  // SOHBET SIL
  // ========================================

  async function deleteConversation(id) {

    if (sendingRef.current) return;

    if (!window.confirm(
      "Bu yapay zekâ sohbetini silmek istediğinizden emin misiniz?"
    )) return;

    try {

      check(await db.rpc(

        "social_ai_delete_conversation",

        {

          p_conversation: id

        }

      ));

      if (conversationId === id) {

        newConversation();

      }

      await loadConversations();

      setNotice("Sohbet silindi.");

    } catch (e) {

      setError(e.message);

    }

  }


  // ========================================
  // YAPAY ZEKAYA MESAJ GONDER
  // ========================================

  async function sendMessage(customMessage) {

    const text = (

      typeof customMessage === "string"

        ? customMessage

        : input

    ).trim();

    if (

      sendingRef.current ||

      historyLoading ||

      !text ||

      !userId

    ) return;


    if (status?.enabled !== true) {

      setError(
        "Yapay zekâ asistanı şu anda aktif değil."
      );

      return;

    }


    if (status?.remaining <= 0) {

      setError(
        "Günlük yapay zekâ mesaj hakkınız doldu."
      );

      return;

    }


    if (!privacyAccepted) {

      setError(
        "Devam etmeden önce yapay zekâ veri işleme bilgilendirmesini okuyun."
      );

      return;

    }


    if (text.length > 2000) {

      setError(
        "Mesajınız en fazla 2000 karakter olabilir."
      );

      return;

    }


    sendingRef.current = true;

    setSending(true);

    setError("");

    setNotice("");

    setInput("");

    const temporaryId =
      crypto.randomUUID();


    setMessages(old => [

      ...old,

      {

        id: temporaryId,

        role: "user",

        content: text,

        created_at: new Date().toISOString(),

        pending: true

      }

    ]);


    try {

      const result = await db.functions.invoke(

        "social-ai-support",

        {

          body: {

            message: text,

            conversation_id: conversationId

          }

        }

      );


      if (result.error) {

        let errorMessage =
          result.error.message;

        try {

          if (result.error.context?.json) {

            const detail =
              await result.error.context.json();

            errorMessage =
              detail.error || errorMessage;

          }

        } catch {

          // Genel hata mesaji korunur.

        }

        throw new Error(errorMessage);

      }


      const data = result.data;


      if (

        !data?.success ||

        !data?.conversation_id ||

        typeof data.answer !== "string"

      ) {

        throw new Error(

          data?.error ||

          "Yapay zekâ geçerli bir cevap oluşturamadı."

        );

      }


      if (!mountedRef.current) return;


      setConversationId(
        data.conversation_id
      );


      // Sunucuda kaydedilen sohbeti getir.
      // Yerel gecici mesajlari gercek
      // veritabani kayitlariyla degistir.

      const saved = await db

        .from("social_ai_messages")

        .select("id,role,content,created_at")

        .eq(
          "conversation_id",
          data.conversation_id
        )

        .eq("user_id", userId)

        .order("created_at", {
          ascending: false
        })

        .limit(200);


      if (saved.error) {

        setMessages(old => [

          ...old.map(item =>

            item.id === temporaryId

              ? {
                  ...item,
                  pending: false
                }

              : item

          ),

          {

            id: crypto.randomUUID(),

            role: "assistant",

            content: data.answer,

            created_at: new Date().toISOString()

          }

        ]);

        setNotice(
          "Cevap alındı ancak geçmiş yenilenemedi."
        );

      } else {

        setMessages(
          [...(saved.data || [])].reverse()
        );

      }


      setStatus(old => ({

        ...old,

        remaining:
          data.remaining ?? old?.remaining

      }));


      await Promise.allSettled([

        loadConversations(),

        loadStatus()

      ]);


    } catch (e) {

      if (mountedRef.current) {

        setMessages(old =>

          old.filter(
            item => item.id !== temporaryId
          )

        );

        setInput(text);

        setError(

          e.message ||

          "Yapay zekâ bağlantısı kurulamadı."

        );

        await Promise.allSettled([
          loadStatus()
        ]);

      }

    } finally {

      sendingRef.current = false;

      if (mountedRef.current) {

        setSending(false);

        inputRef.current?.focus();

      }

    }

  }


  // ========================================
  // CEVAP KOPYALA
  // ========================================

  async function copyMessage(message) {

    try {

      await navigator.clipboard.writeText(
        message.content
      );

      setCopied(message.id);

    } catch {

      setError(
        "Mesaj panoya kopyalanamadı."
      );

    }

  }


  // ========================================
  // GERCEK DESTEK EKIBI
  // ========================================

  function openSupport() {

    setSupportOpen(true);

    setSupportSubject("");

    setSupportMessage("");

    setSupportConfirm(false);

    setError("");

    setNotice("");

  }


  async function createSupportTicket(e) {

    e.preventDefault();

    if (

      supportBusyRef.current ||

      !supportConfirm ||

      supportSubject.trim().length < 3 ||

      !supportMessage.trim()

    ) return;


    supportBusyRef.current = true;

    setSupportBusy(true);

    setError("");

    setNotice("");

    try {

      const ticketId = check(

        await db.rpc(

          "social_ai_create_support_ticket",

          {

            p_subject:
              supportSubject.trim(),

            p_message:
              supportMessage.trim()

          }

        )

      );


      setSupportOpen(false);

      setSupportSubject("");

      setSupportMessage("");

      setSupportConfirm(false);

      setNotice(

        "Destek talebiniz oluşturuldu. Talep numarası: "

        + ticketId

      );

    } catch (e) {

      setError(e.message);

    } finally {

      supportBusyRef.current = false;

      setSupportBusy(false);

    }

  }


  // ========================================
  // GIRIS KONTROLU
  // ========================================

  if (!userId) {

    return (

      <section className="csai-login">

        <h2>CAN SOCIAL AI</h2>

        <p>
          Yapay zekâ asistanını kullanmak için
          giriş yapmalısınız.
        </p>

      </section>

    );

  }


  const ready =

    status?.enabled === true &&

    status?.remaining > 0 &&

    privacyAccepted &&

    !loading &&

    !sending &&

    !historyLoading;


  // ========================================
  // ANA TASARIM
  // ========================================

  return (

    <section className="csai-app">


      {/* MOBIL ARKA PLAN */}

      {sidebarOpen && (

        <div

          className="csai-mobile-overlay"

          onClick={() => setSidebarOpen(false)}

        />

      )}


      {/* SOL SOHBET MENUSU */}

      <aside className={

        "csai-sidebar " +

        (sidebarOpen ? "csai-sidebar-open" : "")

      }>

        <div className="csai-brand">

          {logo ? (

            <img src={logo} alt="CAN SOCIAL" />

          ) : (

            <span className="csai-brand-icon">
              🤖
            </span>

          )}

          <div>

            <strong>CAN SOCIAL AI</strong>

            <small>POWERED BY OPENAI</small>

          </div>

        </div>


        <button

          type="button"

          className="csai-new-chat"

          disabled={sending}

          onClick={newConversation}

        >

          ＋ Yeni Sohbet

        </button>


        <div className="csai-history-label">

          SOHBET GEÇMİŞİ

        </div>


        <div className="csai-history">

          {!conversations.length && (

            <p className="csai-muted">

              Henüz sohbet bulunmuyor.

            </p>

          )}


          {conversations.map(item => (

            <div

              key={item.id}

              className={

                "csai-history-item " +

                (

                  conversationId === item.id

                    ? "active"

                    : ""

                )

              }

            >

              <button

                type="button"

                disabled={sending}

                className="csai-history-title"

                onClick={() =>
                  openConversation(item.id)
                }

              >

                <span>💬</span>

                <span>
                  {item.title || "Yeni Sohbet"}
                </span>

              </button>


              <button

                type="button"

                disabled={sending}

                className="csai-delete-chat"

                aria-label="Sohbeti sil"

                title="Sohbeti sil"

                onClick={() =>
                  deleteConversation(item.id)
                }

              >

                🗑

              </button>

            </div>

          ))}

        </div>


        <div className="csai-sidebar-footer">

          <div className="csai-limit-card">

            <small>Günlük Mesaj Hakkı</small>

            <strong>

              {status
                ? `${status.remaining} / ${status.daily_limit}`
                : "—"}

            </strong>

            <div className="csai-progress">

              <div

                style={{

                  width: status?.daily_limit

                    ? `${Math.min(

                        100,

                        Math.max(

                          0,

                          status.remaining /

                          status.daily_limit * 100

                        )

                      )}%`

                    : "0%"

                }}

              />

            </div>

          </div>


          <button

            type="button"

            className="csai-support-button"

            onClick={openSupport}

          >

            🎧 Gerçek Destek Ekibi

          </button>


          <small className="csai-copyright">

            CAN SOFTWARE OFFICIAL

            <br />

            V7.0 — AI SUPPORT

          </small>

        </div>

      </aside>


      {/* ANA SOHBET EKRANI */}

      <main className="csai-main">


        <header className="csai-header">

          <button

            type="button"

            className="csai-mobile-menu"

            onClick={() =>
              setSidebarOpen(!sidebarOpen)
            }

          >

            ☰

          </button>


          <div className="csai-header-avatar">

            🤖

          </div>


          <div className="csai-header-title">

            <strong>

              {status?.assistant_name || "CAN SOCIAL AI"}

            </strong>

            <small>

              <span className={

                "csai-status-dot " +

                (status?.enabled ? "online" : "")

              } />

              {loading

                ? "Kontrol ediliyor..."

                : status?.enabled

                  ? "Yapay zekâ etkin"

                  : "Şu anda kapalı"}

            </small>

          </div>


          <button

            type="button"

            className="csai-icon-button"

            title="Durumu yenile"

            aria-label="Durumu yenile"

            onClick={refreshStatus}

            disabled={sending}

          >

            ↻

          </button>


          {onClose && (

            <button

              type="button"

              className="csai-icon-button"

              onClick={onClose}

            >

              ✕

            </button>

          )}

        </header>


        {/* BILDIRIMLER */}

        {error && (

          <div className="csai-error" role="alert">

            <span>{error}</span>

            <button

              type="button"

              onClick={() => setError("")}

            >

              ✕

            </button>

          </div>

        )}


        {notice && (

          <div className="csai-success" role="status">

            <span>{notice}</span>

            <button

              type="button"

              onClick={() => setNotice("")}

            >

              ✕

            </button>

          </div>

        )}


        {/* SOHBET ICERIGI */}

        <div className="csai-chat-body">

          {loading || historyLoading ? (

            <div className="csai-loading">

              <div className="csai-spinner" />

              <p>Yükleniyor...</p>

            </div>

          ) : !messages.length ? (

            <div className="csai-welcome">

              <div className="csai-welcome-logo">

                {logo ? (

                  <img
                    src={logo}
                    alt="CAN SOCIAL"
                  />

                ) : "🤖"}

              </div>

              <small>CAN SOFTWARE OFFICIAL</small>

              <h1>Merhaba! 👋</h1>

              <h2>Bugün sana nasıl yardımcı olabilirim?</h2>

              <p>

                Ben CAN SOCIAL yapay zekâ destek

                asistanıyım. Hesabın, mesajlaşma,

                gizlilik ve platform özellikleriyle

                ilgili bana soru sorabilirsin.

              </p>


              <div className="csai-suggestions">

                {SUGGESTIONS.map(item => (

                  <button

                    type="button"

                    className="csai-suggestion"

                    key={item.title}

                    disabled={sending}

                    onClick={() => {

                      setInput(item.message);

                      inputRef.current?.focus();

                    }}

                  >

                    <span>{item.icon}</span>

                    <strong>{item.title}</strong>

                    <small>Bir soru sor →</small>

                  </button>

                ))}

              </div>

            </div>

          ) : (

            <div className="csai-message-list">

              {messages.map(message => (

                <article

                  key={message.id}

                  className={

                    "csai-message " +

                    (

                      message.role === "user"

                        ? "user"

                        : "assistant"

                    )

                  }

                >

                  <div className="csai-message-avatar">

                    {

                      message.role === "user"

                        ? "👤"

                        : "🤖"

                    }

                  </div>


                  <div className="csai-message-content">

                    <div className="csai-message-meta">

                      <strong>

                        {message.role === "user"

                          ? "Sen"

                          : "CAN SOCIAL AI"}

                      </strong>

                      <small>

                        {formatDate(message.created_at)}

                      </small>

                    </div>


                    <div className="csai-message-text">

                      {message.content}

                    </div>


                    {message.role === "assistant" && (

                      <button

                        type="button"

                        className="csai-copy-button"

                        onClick={() =>
                          copyMessage(message)
                        }

                      >

                        {copied === message.id

                          ? "✓ Kopyalandı"

                          : "▣ Kopyala"}

                      </button>

                    )}

                  </div>

                </article>

              ))}

            </div>

          )}


          {sending && (

            <div className="csai-typing">

              <span>🤖</span>

              <div className="csai-typing-dots">

                <i />

                <i />

                <i />

              </div>

              <small>

                CAN SOCIAL AI düşünüyor...

              </small>

            </div>

          )}


          <div ref={bottomRef} />

        </div>


        {/* VERI ISLEME BILGILENDIRMESI */}

        {!privacyAccepted && status?.enabled && (

          <div className="csai-privacy">

            <p>

              Yapay zekâya gönderdiğiniz mesajlar cevap

              oluşturulması için OpenAI'a iletilir ve

              sohbet geçmişiniz CAN SOCIAL sisteminde

              saklanır. Parola, doğrulama kodu, kimlik

              bilgisi veya hassas kişisel veri paylaşmayın.

            </p>

            <label>

              <input

                type="checkbox"

                checked={privacyAccepted}

                onChange={e => {

                  setPrivacyAccepted(e.target.checked);

                  setError("");

                }}

              />

              Bilgilendirmeyi okudum.

            </label>

            {onLegal && (

              <button

                type="button"

                onClick={onLegal}

              >

                Gizlilik ve Yasal Merkez

              </button>

            )}

          </div>

        )}


        {/* MESAJ YAZMA ALANI */}

        <div className="csai-composer-area">

          <form

            className="csai-composer"

            onSubmit={e => {

              e.preventDefault();

              sendMessage();

            }}

          >

            <textarea

              ref={inputRef}

              value={input}

              maxLength={2000}

              rows={2}

              disabled={sending}

              placeholder="CAN SOCIAL AI'ya bir soru sor..."

              onChange={e =>
                setInput(e.target.value)
              }

              onKeyDown={e => {

                if (

                  e.key === "Enter" &&

                  !e.shiftKey &&

                  !e.nativeEvent.isComposing

                ) {

                  e.preventDefault();

                  if (ready) {

                    sendMessage();

                  }

                }

              }}

            />


            <button

              type="submit"

              className="csai-send-button"

              disabled={

                !ready ||

                !input.trim()

              }

              aria-label="Mesaj gönder"

            >

              {sending ? "..." : "↑"}

            </button>

          </form>


          <div className="csai-composer-footer">

            <small>

              Yapay zekâ hata yapabilir. Önemli bilgileri doğrulayın.

            </small>

            <small>

              {input.length}/2000

            </small>

          </div>

        </div>

      </main>


      {/* GERCEK DESTEK TALEBI MODALI */}

      {supportOpen && (

        <div className="csai-modal-backdrop">

          <form

            className="csai-support-modal"

            onSubmit={createSupportTicket}

            role="dialog"

            aria-label="Gerçek destek ekibi"

            aria-modal="true"

          >

            <header>

              <h2>🎧 Gerçek Destek Ekibi</h2>

              <button

                type="button"

                disabled={supportBusy}

                onClick={() =>
                  setSupportOpen(false)
                }

              >

                ✕

              </button>

            </header>


            <p>

              Sorununuzu aşağıya yazın. Talebiniz

              yetkili destek ekibine iletilecektir.

              Yapay zekâ sohbetiniz otomatik olarak

              paylaşılmaz.

            </p>


            {error && (

              <div className="csai-error">

                {error}

              </div>

            )}


            <label>Başlık</label>

            <input

              required

              minLength={3}

              maxLength={100}

              value={supportSubject}

              placeholder="Destek talebinizin başlığı"

              onChange={e =>
                setSupportSubject(e.target.value)
              }

            />


            <label>Sorununuz</label>

            <textarea

              required

              maxLength={3000}

              value={supportMessage}

              placeholder="Sorununuzu detaylı anlatın..."

              onChange={e =>
                setSupportMessage(e.target.value)
              }

            />


            <small>

              {supportMessage.length}/3000

            </small>


            <label className="csai-support-confirm">

              <input

                type="checkbox"

                checked={supportConfirm}

                onChange={e =>
                  setSupportConfirm(e.target.checked)
                }

              />

              Yazdığım bilgilerin destek ekibine

              gönderilmesini istiyorum.

            </label>


            <button

              className="csai-primary-button"

              type="submit"

              disabled={

                supportBusy ||

                !supportConfirm ||

                supportSubject.trim().length < 3 ||

                !supportMessage.trim()

              }

            >

              {supportBusy

                ? "Gönderiliyor..."

                : "Destek Talebi Oluştur"}

            </button>

          </form>

        </div>

      )}

    </section>

  );

}

// ==========================================
// CAN SOCIAL AI SUPPORT V1.0
// END OF FILE
// ==========================================
