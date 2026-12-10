
import React, {
  useEffect,
  useState
} from "react";

export default function FollowButton({
  db,
  user,
  targetId,
  onUpdated
}) {

  const [status, setStatus] =
    useState("loading");

  const [busy, setBusy] = useState(false);

  const [notice, setNotice] =
    useState("");

  useEffect(() => {

    let active = true;

    async function load() {

      setStatus("loading");

      const result = await db.rpc(
        "social_follow_status",
        { p_user: targetId }
      );

      if (!active) return;

      if (result.error) {

        setNotice(result.error.message);
        setStatus("error");

      } else {

        setStatus(result.data || "none");

      }

    }

    if (targetId && targetId !== user.id) {
      load();
    }

    return () => {
      active = false;
    };

  }, [db, user.id, targetId]);

  async function toggle() {

    if (busy) return;

    setBusy(true);
    setNotice("");

    try {

      if (
        status === "following" ||
        status === "requested"
      ) {

        const result = await db.rpc(
          "social_unfollow_user",
          { p_user: targetId }
        );

        if (result.error) {
          throw result.error;
        }

        setStatus("none");

      } else {

        const result = await db.rpc(
          "social_follow_user",
          { p_user: targetId }
        );

        if (result.error) {
          throw result.error;
        }

        setStatus(result.data);

      }

      await onUpdated?.();

    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }

  if (!targetId || targetId === user.id) {
    return null;
  }

  const labels = {
    loading: "Yükleniyor...",
    none: "Takip Et",
    following: "Takibi Bırak",
    requested: "İstek Gönderildi",
    blocked: "Takip Edilemez",
    error: "İşlem Kullanılamıyor"
  };

  return (

    <div>

      <button
        disabled={
          busy ||
          status === "loading" ||
          status === "blocked" ||
          status === "error"
        }
        className={
          status === "following" ||
          status === "requested"
            ? "ghost"
            : ""
        }
        onClick={toggle}
      >

        {busy
          ? "İşleniyor..."
          : labels[status] || "Takip Et"}

      </button>

      {notice && (
        <small className="cs7-error">
          {notice}
        </small>
      )}

    </div>

  );
}
