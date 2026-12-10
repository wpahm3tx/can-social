
import React, {
  useState,
  useEffect
} from "react";

export default function BlockButton({
  db,
  user,
  targetId,
  onUpdated
}) {

  const [blocked, setBlocked] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [ready, setReady] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  useEffect(() => {

    let active = true;

    setReady(false);

    if (!targetId || targetId === user.id) {
      return;
    }

    db.from("social_blocks")
      .select("blocked_id")
      .eq("blocker_id", user.id)
      .eq("blocked_id", targetId)
      .maybeSingle()
      .then(({ data, error }) => {

        if (!active) return;

        if (error) {
          setNotice(error.message);
          return;
        }

        setBlocked(Boolean(data));
        setReady(true);

      });

    return () => {
      active = false;
    };

  }, [db, user.id, targetId]);

  async function toggle() {

    if (busy || !ready) return;

    const accepted = window.confirm(
      blocked
        ? "Kullanıcının engeli kaldırılsın mı?"
        : "Bu kullanıcı engellensin mi?"
    );

    if (!accepted) return;

    setBusy(true);

    try {

      const result = await db.rpc(
        blocked
          ? "social_unblock_user"
          : "social_block_user",
        { p_user: targetId }
      );

      if (result.error) {
        throw result.error;
      }

      setBlocked(old => !old);

      setNotice(
        blocked
          ? "Engel kaldırıldı."
          : "Kullanıcı engellendi."
      );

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

  return (

    <div>

      <button
        className="ghost"
        disabled={busy || !ready}
        onClick={toggle}
      >

        {blocked
          ? "Engeli Kaldır"
          : "Kullanıcıyı Engelle"}

      </button>

      {notice && <p>{notice}</p>}

    </div>

  );
}
