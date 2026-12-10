
import React, {
  useEffect,
  useState
} from "react";

import "./V7.css";

export default function InstallApp() {

  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] =
    useState(false);

  const [notice, setNotice] = useState("");

  useEffect(() => {

    setInstalled(
      window.matchMedia(
        "(display-mode: standalone)"
      ).matches
      || navigator.standalone === true
    );

    function ready(e) {

      e.preventDefault();
      setPrompt(e);

    }

    function complete() {

      setInstalled(true);
      setPrompt(null);

    }

    window.addEventListener(
      "beforeinstallprompt",
      ready
    );

    window.addEventListener(
      "appinstalled",
      complete
    );

    return () => {

      window.removeEventListener(
        "beforeinstallprompt",
        ready
      );

      window.removeEventListener(
        "appinstalled",
        complete
      );

    };

  }, []);

  async function install() {

    if (!prompt) {

      setNotice(
        "Tarayıcı menüsünden Uygulamayı Yükle " +
        "veya Ana Ekrana Ekle seçeneğini kullan."
      );

      return;

    }

    await prompt.prompt();

    const result = await prompt.userChoice;

    if (result.outcome === "accepted") {

      setNotice("Kurulum isteği kabul edildi.");

    }

    setPrompt(null);
  }

  if (installed) return null;

  return (

    <section className="cs7-install-app">

      <div>

        <strong>CAN SOCIAL APP</strong>

        <p>
          CAN SOCIAL'ı cihazına yükle.
        </p>

      </div>

      <button onClick={install}>

        Uygulamayı Yükle

      </button>

      {notice && <p>{notice}</p>}

    </section>

  );
}
