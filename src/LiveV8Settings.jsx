import React from "react";
import LiveOBS from "./LiveOBS.jsx";
import LiveGuests from "./LiveGuests.jsx";
import LiveModerators from "./LiveModerators.jsx";
import "./LiveV8.css";
export default function LiveV8Settings(props){return <section className="cs-v8-live-card"><h2>CAN SOCIAL LIVE V8</h2>{props.live.user_id===props.user.id&&<LiveOBS/>}<LiveGuests {...props}/><LiveModerators {...props}/></section>}
