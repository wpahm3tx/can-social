import React from "react";

import LiveOBS from "./LiveOBS.jsx";
import LiveGuests from "./LiveGuests.jsx";
import LiveModerators from "./LiveModerators.jsx";

import "./LiveV8.css";

export default function LiveV8Settings({
  db,
  user,
  live,
  people = []
}) {

  const host = live.user_id === user.id;

  return (

    <section className="cs-v8-live-card">

      <h2>CAN SOCIAL LIVE V8.0</h2>

      {host && <LiveOBS db={db} live={live} />}

      <LiveGuests
        db={db}
        user={user}
        live={live}
        people={people}
      />

      <LiveModerators
        db={db}
        user={user}
        live={live}
        people={people}
      />

    </section>

  );

}
