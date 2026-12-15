/* IkBenMedia: videogesprek voor twee personen, rechtstreeks in de browser (WebRTC).
   Beeld en geluid zijn altijd versleuteld (DTLS-SRTP) en gaan zo direct mogelijk tussen de twee
   browsers. PeerJS (0.peerjs.com) helpt alleen om elkaar te vinden; lukt een directe verbinding
   niet, dan loopt het versleutelde beeld via een doorgeefserver van PeerJS.
   De code staat achter # in de link, zodat hij niet naar een server gaat. Wie het eerst binnen
   is, neemt de vaste naam van het gesprek; de tweede belt die naam. */
(() => {
  "use strict";
  const basis = document.querySelector("[data-gesprek]");
  if (!basis) return;
  const stappen = [...basis.querySelectorAll("[data-stap]")];
  const toonStap = (naam) => stappen.forEach((s) => { s.hidden = s.dataset.stap !== naam; });
  const CODE = /^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/;
  const tekens = "abcdefghjkmnpqrstuvwxyz23456789";
  const maakCode = () => {
    const c = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => tekens[b % tekens.length]).join("");
    return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
  };
  const leesCode = () => decodeURIComponent(location.hash.slice(1)).trim().toLowerCase();

  /* ── Stap 1: code ── */
  const codeForm = basis.querySelector("[data-code-form]");
  const codeVeld = document.getElementById("g-code");
  const codeFout = document.getElementById("fout-g-code");
  codeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    let c = codeVeld.value.trim().toLowerCase();
    if (c.includes("#")) c = c.split("#").pop();
    if (!CODE.test(c)) {
      codeFout.textContent = "Deze code klopt niet. Een code ziet eruit als abcd-efgh-jkmn.";
      codeFout.hidden = false;
      codeVeld.setAttribute("aria-invalid", "true");
      return;
    }
    location.hash = c;
  });
  basis.querySelector("[data-nieuw]").addEventListener("click", () => { location.hash = maakCode(); });

  /* ── Camera en microfoon ── */
  let stroom = null;
  let micAan = true;
  let camAan = true;
  const voorbeeld = basis.querySelector("[data-voorbeeld]");
  const voorMelding = basis.querySelector("[data-voor-melding]");
  const zelf = basis.querySelector("[data-zelf]");
  const ander = basis.querySelector("[data-ander]");

  async function startMedia() {
    if (stroom) return stroom;
    voorMelding.hidden = false;
    voorMelding.textContent = "Camera wordt gestart...";
    const pogingen = [{ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true }, { video: false, audio: true }];
    for (const p of pogingen) {
      try {
        stroom = await navigator.mediaDevices.getUserMedia(p);
        break;
      } catch { /* volgende poging */ }
    }
    if (!stroom) {
      voorMelding.textContent = "Geen toegang tot camera en microfoon. Geef de browser toestemming en laad de pagina opnieuw. Lukt het niet? Bel 06 28 35 12 90.";
      return null;
    }
    camAan = stroom.getVideoTracks().length > 0;
    // Stopt de camera onderweg (bijvoorbeeld omdat een ander programma hem pakt)? Zeg dat dan.
    stroom.getVideoTracks().forEach((t) => t.addEventListener("ended", () => {
      if (!stroom) return;
      camAan = false;
      werkKnoppenBij();
      camKnoppen.forEach((k) => { k.disabled = true; });
      voorMelding.hidden = false;
      voorMelding.textContent = "Uw camera is gestopt. Sluit andere programma's die de camera gebruiken en laad de pagina opnieuw.";
      if (actief) zetStatus("Uw camera is gestopt. De ander hoort u nog wel. Laad de pagina opnieuw om de camera terug te krijgen.");
    }));
    voorbeeld.srcObject = stroom;
    voorMelding.hidden = camAan;
    if (!camAan) voorMelding.textContent = "Geen camera gevonden. U doet mee met alleen geluid.";
    werkKnoppenBij();
    return stroom;
  }

  const micKnoppen = basis.querySelectorAll("[data-mic]");
  const camKnoppen = basis.querySelectorAll("[data-cam]");
  function werkKnoppenBij() {
    micKnoppen.forEach((k) => { k.textContent = micAan ? "Microfoon aan" : "Microfoon uit"; k.setAttribute("aria-pressed", String(micAan)); });
    const heeftCam = stroom && stroom.getVideoTracks().length > 0;
    camKnoppen.forEach((k) => {
      k.textContent = camAan ? "Camera aan" : "Camera uit";
      k.setAttribute("aria-pressed", String(camAan));
      k.disabled = !heeftCam;
    });
    zelf.hidden = !camAan;
  }
  micKnoppen.forEach((k) => k.addEventListener("click", () => {
    micAan = !micAan;
    stroom?.getAudioTracks().forEach((t) => { t.enabled = micAan; });
    werkKnoppenBij();
  }));
  camKnoppen.forEach((k) => k.addEventListener("click", () => {
    camAan = !camAan;
    stroom?.getVideoTracks().forEach((t) => { t.enabled = camAan; });
    voorMelding.hidden = camAan;
    if (!camAan) voorMelding.textContent = "Uw camera staat uit.";
    werkKnoppenBij();
  }));

  /* ── Verbinding ── */
  const statusEl = basis.querySelector("[data-status]");
  const wacht = basis.querySelector("[data-wacht]");
  let peer = null;
  let gesprek = null;
  let rol = null;
  let actief = false;
  let herstelWekker = null;
  const zetStatus = (t) => { statusEl.textContent = t; };

  function ruimOp() {
    clearTimeout(herstelWekker);
    if (gesprek) { try { gesprek.close(); } catch { /* al dicht */ } }
    gesprek = null;
    if (peer) { try { peer.destroy(); } catch { /* al weg */ } }
    peer = null;
  }

  function herstel(tekst) {
    if (!actief) return;
    zetStatus(tekst);
    ruimOp();
    ander.srcObject = null;
    wacht.hidden = false;
    herstelWekker = setTimeout(verbind, 1500 + Math.random() * 1500);
  }

  // De ander is weg of de verbinding is kapot. Wie de vaste naam heeft, blijft gewoon wachten;
  // de tweede begint opnieuw (en neemt de vaste naam over als die vrij is gekomen).
  function anderWeg(call, tekst) {
    if (gesprek !== call || !actief) return;
    if (rol === "a") {
      try { call.close(); } catch { /* al dicht */ }
      gesprek = null;
      ander.srcObject = null;
      wacht.hidden = false;
      zetStatus(tekst);
    } else {
      herstel(tekst);
    }
  }

  function koppel(call) {
    gesprek = call;
    call.on("stream", (s) => {
      ander.srcObject = s;
      ander.play().catch(() => {});
      wacht.hidden = true;
      zetStatus("Verbonden. Beeld en geluid zijn versleuteld.");
    });
    call.on("close", () => anderWeg(call, "De ander is weg. Wachten tot de ander terugkomt..."));
    call.on("error", () => anderWeg(call, "De verbinding viel weg. Wachten op de ander..."));
    const pc = call.peerConnection;
    if (pc) {
      let wekker = null;
      pc.addEventListener("iceconnectionstatechange", () => {
        clearTimeout(wekker);
        const s = pc.iceConnectionState;
        if (s === "failed" || s === "closed") anderWeg(call, "De ander is weg. Wachten tot de ander terugkomt...");
        if (s === "disconnected") {
          zetStatus("De verbinding hapert...");
          wekker = setTimeout(() => { if (pc.iceConnectionState !== "connected") anderWeg(call, "De ander is weg. Wachten tot de ander terugkomt..."); }, 5000);
        }
        if ((s === "connected" || s === "completed") && gesprek === call) zetStatus("Verbonden. Beeld en geluid zijn versleuteld.");
      });
    }
  }

  function bijFout(err) {
    if (!actief) return;
    if (err.type === "unavailable-id" && rol === "a?") { ruimOp(); wordTweede(); return; }
    if (err.type === "peer-unavailable") { herstel("Wachten tot de ander binnenkomt..."); return; }
    if (err.type === "browser-incompatible") { zetStatus("Deze browser kan geen videogesprek voeren. Probeer Chrome, Edge, Firefox of Safari."); return; }
    herstel("Geen verbinding met de server. Opnieuw proberen...");
  }

  const kamer = () => "ikbenmedia-" + leesCode();

  function verbind() {
    if (!actief) return;
    zetStatus("Verbinden...");
    rol = "a?";
    peer = new Peer(kamer(), { debug: 0 });
    peer.on("open", () => {
      rol = "a";
      zetStatus("Wachten tot de ander binnenkomt...");
    });
    peer.on("call", (call) => {
      // Er kunnen maar twee mensen in een gesprek. Een nieuwe beller vervangt een verbinding
      // die al niet meer werkt (bijvoorbeeld na het herladen van de pagina).
      const pc = gesprek?.peerConnection;
      if (gesprek && pc && ["connected", "completed", "checking", "new"].includes(pc.iceConnectionState) && ander.srcObject) {
        call.close();
        return;
      }
      if (gesprek) { const oud = gesprek; gesprek = null; try { oud.close(); } catch { /* al dicht */ } }
      call.answer(stroom);
      koppel(call);
    });
    peer.on("error", bijFout);
    peer.on("disconnected", () => { if (actief && rol === "a" && peer && !peer.destroyed) peer.reconnect(); });
  }

  function wordTweede() {
    rol = "b";
    peer = new Peer({ debug: 0 });
    peer.on("open", () => {
      zetStatus("De ander is er. Verbinden...");
      // Altijd om beeld en geluid vragen, ook als deze kant zelf geen camera heeft
      koppel(peer.call(kamer(), stroom, { constraints: { offerToReceiveAudio: true, offerToReceiveVideo: true } }));
    });
    peer.on("error", bijFout);
  }

  basis.querySelector("[data-deelnemen]").addEventListener("click", async () => {
    if (!(await startMedia())) return;
    if (typeof Peer === "undefined") { zetStatus("Het videogesprek kon niet laden. Laad de pagina opnieuw."); }
    zelf.srcObject = stroom;
    toonStap("in");
    werkKnoppenBij();
    zelf.play().catch(() => {});
    actief = true;
    wacht.hidden = false;
    verbind();
  });

  basis.querySelector("[data-ophangen]").addEventListener("click", () => {
    actief = false;
    ruimOp();
    stopScherm();
    stroom?.getTracks().forEach((t) => t.stop());
    stroom = null;
    ander.srcObject = null;
    toonStap("klaar");
  });
  basis.querySelector("[data-opnieuw]").addEventListener("click", () => naarVoor());

  basis.querySelector("[data-kopieer]").addEventListener("click", async (e) => {
    try { await navigator.clipboard.writeText(location.href); e.target.textContent = "Link gekopieerd"; }
    catch { e.target.textContent = "Kopieer de link uit de adresbalk"; }
    setTimeout(() => { e.target.textContent = "Link kopiëren"; }, 3000);
  });

  /* ── Scherm delen (op de computer) ── */
  const schermKnop = basis.querySelector("[data-scherm]");
  let schermSpoor = null;
  const videoZender = () => gesprek?.peerConnection?.getSenders().find((s) => s.track && s.track.kind === "video");
  function stopScherm() {
    if (!schermSpoor) return;
    schermSpoor.stop();
    schermSpoor = null;
    const cam = stroom?.getVideoTracks()[0];
    if (cam) videoZender()?.replaceTrack(cam);
    zelf.srcObject = stroom;
    schermKnop.textContent = "Scherm delen";
  }
  if (navigator.mediaDevices?.getDisplayMedia && !/Mobi|Android/i.test(navigator.userAgent)) {
    schermKnop.hidden = false;
    schermKnop.addEventListener("click", async () => {
      if (schermSpoor) { stopScherm(); return; }
      const zender = videoZender();
      if (!zender) { zetStatus("Scherm delen kan pas als er een verbinding met camera is."); return; }
      try {
        const scherm = await navigator.mediaDevices.getDisplayMedia({ video: true });
        schermSpoor = scherm.getVideoTracks()[0];
        await zender.replaceTrack(schermSpoor);
        zelf.srcObject = scherm;
        schermKnop.textContent = "Stop met delen";
        schermSpoor.addEventListener("ended", stopScherm);
      } catch { /* bezoeker koos niets */ }
    });
  }

  /* ── Welke stap tonen ── */
  async function naarVoor() {
    toonStap("voor");
    await startMedia();
  }
  function kies() {
    const c = leesCode();
    if (CODE.test(c)) {
      if (actief) return;
      naarVoor();
    } else {
      if (actief) { actief = false; ruimOp(); }
      toonStap("start");
    }
  }
  window.addEventListener("hashchange", kies);
  window.addEventListener("pagehide", () => { actief = false; ruimOp(); });
  kies();
})();
