/* IkBenMedia: afsprakenpagina. Toont vrije tijden uit _bron/agenda.json en verstuurt een
   aanvraag via FormSubmit, net als het contactformulier. Alles werkt in Nederlandse tijd. */
(() => {
  "use strict";
  const form = document.querySelector("[data-afspraak]");
  const bron = document.getElementById("agenda-gegevens");
  if (!form || !bron) return;
  const agenda = JSON.parse(bron.textContent);
  const ZONE = "Europe/Amsterdam";
  const DAGNAMEN = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
  const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus",
    "september", "oktober", "november", "december"];
  const duur = agenda.duur_minuten || 30;
  const twee = (n) => String(n).padStart(2, "0");
  const naarMin = (t) => { const [u, m] = t.split(":").map(Number); return u * 60 + m; };
  const naarTijd = (min) => `${twee(Math.floor(min / 60))}:${twee(min % 60)}`;

  // Datum en tijd zoals ze nu in Nederland zijn, los van de klok van de bezoeker
  const delen = (moment) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(moment).filter((p) => p.type !== "literal").map((p) => [p.type, Number(p.value)]));
  const nu = delen(new Date());
  const dagNummer = (j, m, d) => Math.round(Date.UTC(j, m - 1, d) / 864e5);
  const vandaag = dagNummer(nu.year, nu.month, nu.day);
  const nuMin = vandaag * 1440 + nu.hour * 60 + nu.minute;
  const vanNummer = (n) => { const d = new Date(n * 864e5); return { j: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay() }; };
  const isoDatum = ({ j, m, d }) => `${j}-${twee(m)}-${twee(d)}`;

  // Alle vrije tijden per dag
  const vrij = new Map();
  const vrijeDagen = new Set(agenda.vrije_dagen || []);
  const bezet = new Set(agenda.bezet || []);
  for (let n = vandaag; n <= vandaag + (agenda.dagen_vooruit || 28); n++) {
    const dag = vanNummer(n);
    const iso = isoDatum(dag);
    if (vrijeDagen.has(iso)) continue;
    const tijden = [];
    for (const blok of agenda.tijden[DAGNAMEN[dag.wd]] || []) {
      const [van, tot] = blok.split("-").map(naarMin);
      for (let t = van; t + duur <= tot; t += duur) {
        if (n * 1440 + t - nuMin < (agenda.uren_vooraf || 0) * 60) continue;
        if (bezet.has(`${iso} ${naarTijd(t)}`)) continue;
        tijden.push(t);
      }
    }
    if (tijden.length) vrij.set(n, tijden);
  }

  const dagenEl = form.querySelector("[data-dagen]");
  const maandEl = form.querySelector("[data-maand]");
  const vorige = form.querySelector("[data-vorige]");
  const volgende = form.querySelector("[data-volgende]");
  const tijdenVeld = form.querySelector("[data-tijden-veld]");
  const tijdenEl = form.querySelector("[data-tijden]");
  const tijdenTitel = form.querySelector("[data-tijden-titel]");
  const foutMoment = document.getElementById("fout-moment");
  const eersteVrij = [...vrij.keys()][0];
  const laatsteDag = vanNummer(vandaag + (agenda.dagen_vooruit || 28));
  let toon = vanNummer(eersteVrij ?? vandaag);
  toon = { j: toon.j, m: toon.m };
  let gekozenDag = null;
  let gekozenTijd = null;

  const langeDatum = (n) => { const d = vanNummer(n); return `${DAGNAMEN[d.wd]} ${d.d} ${MAANDEN[d.m - 1]} ${d.j}`; };

  function tekenMaand() {
    maandEl.textContent = `${MAANDEN[toon.m - 1]} ${toon.j}`;
    dagenEl.replaceChildren();
    const eerste = dagNummer(toon.j, toon.m, 1);
    const leeg = (vanNummer(eerste).wd + 6) % 7; // maandag eerst
    for (let i = 0; i < leeg; i++) dagenEl.append(document.createElement("span"));
    const dagenInMaand = new Date(Date.UTC(toon.j, toon.m, 0)).getUTCDate();
    for (let d = 1; d <= dagenInMaand; d++) {
      const n = eerste + d - 1;
      const knop = document.createElement("button");
      knop.type = "button";
      knop.className = "agenda-dag";
      knop.textContent = d;
      const open = vrij.has(n);
      knop.disabled = !open;
      knop.setAttribute("aria-label", `${langeDatum(n)}${open ? `, ${vrij.get(n).length} tijden vrij` : ", niet beschikbaar"}`);
      knop.setAttribute("aria-pressed", String(n === gekozenDag));
      if (n === vandaag) knop.classList.add("is-vandaag");
      knop.addEventListener("click", () => kiesDag(n));
      dagenEl.append(knop);
    }
    const huidigeMaand = vanNummer(vandaag);
    vorige.disabled = toon.j * 12 + toon.m <= huidigeMaand.j * 12 + huidigeMaand.m;
    volgende.disabled = toon.j * 12 + toon.m >= laatsteDag.j * 12 + laatsteDag.m;
  }

  function kiesDag(n) {
    gekozenDag = n;
    gekozenTijd = null;
    tekenMaand();
    tijdenEl.replaceChildren();
    tijdenTitel.textContent = `Tijd op ${langeDatum(n)}`;
    for (const t of vrij.get(n)) {
      const label = document.createElement("label");
      label.className = "keuze";
      label.innerHTML = `<input type="radio" name="tijd" value="${naarTijd(t)}"><span>${naarTijd(t)}</span>`;
      label.querySelector("input").addEventListener("change", () => { gekozenTijd = t; foutMoment.hidden = true; });
      tijdenEl.append(label);
    }
    tijdenVeld.hidden = false;
    tijdenEl.querySelector("input").focus();
  }

  vorige.addEventListener("click", () => { toon = toon.m === 1 ? { j: toon.j - 1, m: 12 } : { j: toon.j, m: toon.m - 1 }; tekenMaand(); });
  volgende.addEventListener("click", () => { toon = toon.m === 12 ? { j: toon.j + 1, m: 1 } : { j: toon.j, m: toon.m + 1 }; tekenMaand(); });
  tekenMaand();
  if (!vrij.size) {
    foutMoment.textContent = "Er zijn op dit moment geen vrije tijden. Bel of sms naar 06 28 35 12 90.";
    foutMoment.hidden = false;
  }

  // Telefoonnummer is nodig als ik moet bellen
  const telOptioneel = form.querySelector("[data-tel-optioneel]");
  const soort = () => form.querySelector('input[name="soort"]:checked').value;
  form.querySelectorAll('input[name="soort"]').forEach((r) => r.addEventListener("change", () => {
    telOptioneel.hidden = soort() === "telefoon";
    if (document.getElementById("a-telefoon").getAttribute("aria-invalid") === "true") controleer("a-telefoon");
  }));

  const regels = {
    "a-naam": (v) => v.trim() ? "" : "Vul uw naam in.",
    "a-email": (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Vul een geldig e-mailadres in, bijvoorbeeld naam@bedrijf.nl.",
    "a-telefoon": (v) => soort() !== "telefoon" || v.replace(/\D/g, "").length >= 9 ? "" : "Vul het nummer in waarop ik u kan bellen.",
  };
  const controleer = (id) => {
    const veld = document.getElementById(id);
    const melding = regels[id](veld.value);
    const fout = document.getElementById("fout-" + id);
    veld.setAttribute("aria-invalid", String(Boolean(melding)));
    fout.textContent = melding;
    fout.hidden = !melding;
    return !melding;
  };
  Object.keys(regels).forEach((id) => {
    const veld = document.getElementById(id);
    veld.addEventListener("blur", () => { if (veld.value) controleer(id); });
    veld.addEventListener("input", () => { if (veld.getAttribute("aria-invalid") === "true") controleer(id); });
  });

  // Een willekeurige, lastig te raden code voor het videogesprek
  const maakCode = () => {
    const tekens = "abcdefghjkmnpqrstuvwxyz23456789";
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    const c = [...bytes].map((b) => tekens[b % tekens.length]).join("");
    return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
  };

  // Van Nederlandse tijd naar een tijdstip in UTC (voor het agendabestand)
  const naarUtc = (n, min) => {
    const d = vanNummer(n);
    let gok = Date.UTC(d.j, d.m - 1, d.d, Math.floor(min / 60), min % 60);
    for (let i = 0; i < 2; i++) {
      const p = delen(new Date(gok));
      const verschil = (dagNummer(p.year, p.month, p.day) * 1440 + p.hour * 60 + p.minute) - (n * 1440 + min);
      gok -= verschil * 60000;
    }
    return new Date(gok);
  };
  const icsTijd = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  const velden = form.querySelector("[data-velden]");
  const bedankt = form.querySelector("[data-bedankt]");
  const status = form.querySelector("[data-status]");
  const verstuur = form.querySelector("[data-verstuur]");
  const geladen = Date.now();
  let echteKlik = false;
  verstuur.addEventListener("click", (e) => { echteKlik = e.isTrusted; });
  let laatste = null;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.textContent = "";
    status.classList.remove("is-fout");
    if (gekozenDag === null || gekozenTijd === null) {
      foutMoment.textContent = gekozenDag === null ? "Kies eerst een dag in de agenda." : "Kies nog een tijd.";
      foutMoment.hidden = false;
      (gekozenDag === null ? dagenEl.querySelector("button:not(:disabled)") : tijdenEl.querySelector("input"))?.focus();
      return;
    }
    const fout = Object.keys(regels).filter((id) => !controleer(id));
    if (fout.length) { document.getElementById(fout[0]).focus(); return; }

    const d = new FormData(form);
    const isVideo = soort() === "video";
    const code = isVideo ? maakCode() : "";
    const link = isVideo ? new URL(form.dataset.gesprekUrl, location.href).href + "#" + code : "";
    const datum = langeDatum(gekozenDag);
    const tijd = `${naarTijd(gekozenTijd)} tot ${naarTijd(gekozenTijd + duur)}`;
    laatste = { datum, tijd, link, isVideo, begin: naarUtc(gekozenDag, gekozenTijd), naam: d.get("naam").trim() };

    // Robotkenmerken: vangveld ingevuld, binnen een paar seconden klaar of geen echte klik
    const robot = d.get("_honey") || Date.now() - geladen < 4000 || !echteKlik;
    echteKlik = false;
    if (robot) { toonBedankt(); return; }

    const gegevens = {
      Naam: laatste.naam,
      email: d.get("email").trim(),
      Telefoon: d.get("telefoon").trim() || "niet ingevuld",
      Soort: isVideo ? "Videogesprek op de site" : "Telefoongesprek (ik bel)",
      Datum: datum,
      Tijd: `${tijd} (Nederlandse tijd)`,
      Onderwerp: d.get("onderwerp").trim() || "niet ingevuld",
      Videolink: link || "niet van toepassing",
      "In agenda.json bij bezet": `${isoDatum(vanNummer(gekozenDag))} ${naarTijd(gekozenTijd)}`,
      _subject: `Afspraak: ${datum}, ${naarTijd(gekozenTijd)}, ${laatste.naam}`,
      _template: "table",
      _captcha: "false",
      _blacklist: d.get("_blacklist"),
      _autoresponse: `Bedankt voor uw aanvraag voor een ${isVideo ? "videogesprek" : "telefoongesprek"} op ${datum} om ${naarTijd(gekozenTijd)} (Nederlandse tijd). ` +
        `Ik bevestig de afspraak zo snel mogelijk per e-mail.` +
        (isVideo ? ` Op het afgesproken moment opent u deze link: ${link}` : " Ik bel u op het afgesproken moment.") +
        " Met vriendelijke groet, Ischa Biesbrouck, IkBenMedia",
    };
    verstuur.disabled = true;
    verstuur.textContent = "Bezig met versturen...";
    const stop = new AbortController();
    const wekker = setTimeout(() => stop.abort(), 20000);
    try {
      const antwoord = await fetch(form.dataset.actie, {
        method: "POST",
        body: JSON.stringify(gegevens),
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        signal: stop.signal,
      });
      const uitslag = await antwoord.json().catch(() => ({}));
      if (!antwoord.ok || String(uitslag.success ?? "true") !== "true") throw new Error(uitslag.message || String(antwoord.status));
      toonBedankt();
    } catch {
      status.innerHTML = "Versturen is niet gelukt. Uw keuze staat er nog; probeer het over een minuut opnieuw. " +
        'Lukt het dan nog niet? Bel of sms naar <a href="tel:+31628351290">06 28 35 12 90</a>.';
      status.classList.add("is-fout");
    } finally {
      clearTimeout(wekker);
      verstuur.disabled = false;
      verstuur.textContent = "Vraag dit moment aan";
    }
  });

  function toonBedankt() {
    form.querySelector("[data-samenvatting]").textContent =
      `${laatste.isVideo ? "Videogesprek" : "Telefoongesprek"} op ${laatste.datum}, ${laatste.tijd} (Nederlandse tijd).`;
    const blok = form.querySelector("[data-link-blok]");
    blok.hidden = !laatste.isVideo;
    if (laatste.isVideo) {
      const a = form.querySelector("[data-link]");
      a.href = laatste.link;
      a.textContent = laatste.link;
    }
    velden.hidden = true;
    bedankt.hidden = false;
    bedankt.focus();
    form.scrollIntoView({ block: "start" });
  }

  form.querySelector("[data-kopieer]").addEventListener("click", async (e) => {
    try { await navigator.clipboard.writeText(laatste.link); e.target.textContent = "Gekopieerd"; }
    catch { e.target.textContent = "Kopiëren lukte niet, selecteer de link"; }
  });

  // Agendabestand (.ics) dat de bezoeker in de eigen agenda kan zetten
  form.querySelector("[data-ics]").addEventListener("click", () => {
    const eind = new Date(laatste.begin.getTime() + duur * 60000);
    const schoon = (t) => t.replace(/[\\;,]/g, (c) => "\\" + c);
    const omschrijving = laatste.isVideo ? `Open op het afgesproken moment: ${laatste.link}` : "Ischa belt u op het afgesproken moment.";
    const regelsIcs = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//IkBenMedia//Afspraak//NL", "METHOD:PUBLISH", "BEGIN:VEVENT",
      `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@ikbenmedia`,
      `DTSTAMP:${icsTijd(new Date())}`, `DTSTART:${icsTijd(laatste.begin)}`, `DTEND:${icsTijd(eind)}`,
      `SUMMARY:${schoon("Kennismaking met IkBenMedia (Ischa Biesbrouck)")}`,
      `DESCRIPTION:${schoon(omschrijving)}`,
      ...(laatste.isVideo ? [`URL:${laatste.link}`, `LOCATION:${schoon(laatste.link)}`] : []),
      "END:VEVENT", "END:VCALENDAR",
    ];
    const blob = new Blob([regelsIcs.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "afspraak-ikbenmedia.ics";
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });
})();
