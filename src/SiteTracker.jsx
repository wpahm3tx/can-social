
import { useEffect } from "react";

export default function SiteTracker({
  db, user, page
}) {
  useEffect(() => {
    if (!user?.id) return;

    let sessionId =
      sessionStorage.getItem("cs7-session");

    if (!sessionId) {
      sessionId = crypto.randomUUID();

      sessionStorage.setItem(
        "cs7-session", sessionId
      );
    }

    const device =
      /Android|iPhone|iPad|Mobile/i
        .test(navigator.userAgent)
        ? "mobile"
        : "desktop";

    function track() {
      if (document.visibilityState !== "visible") {
        return;
      }

      db.rpc("social_track_visit", {
        p_session: sessionId,
        p_page: page || "home",
        p_device: device
      }).then(({ error }) => {
        if (error) console.error(error.message);
      });
    }

    track();

    const timer = setInterval(track, 120000);

    return () => clearInterval(timer);
  }, [db, user?.id, page]);

  return null;
}
