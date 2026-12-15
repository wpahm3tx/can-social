import React from "react";
import ThemeSettings from "./ThemeSettings.jsx";
import InstallApp from "./InstallApp.jsx";
import "./V8.css";
export default function V8Settings({db,user}) {
 return <><ThemeSettings db={db} user={user}/><InstallApp/></>;
}
