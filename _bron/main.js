// IkBenMedia: interactie, zonder frameworks.
(() => {
  const html = document.documentElement;

  /* ── Menu op kleine schermen ── */
  const menuknop = document.querySelector(".menuknop");
  const menu = document.getElementById("hoofdmenu");
  let werkBalkBij = () => {};
  let menuY = 0;
  const zetMenu = (open) => {
    const wasOpen = html.classList.contains("menu-open");
    if (open && !wasOpen) menuY = scrollY;
    menuknop.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("is-open", open);
    html.classList.toggle("menu-open", open);
    // Het scrollslot kan de pagina naar boven zetten; zet de bezoeker terug waar hij was
    if (!open && wasOpen && scrollY !== menuY) scrollTo({ top: menuY, behavior: "instant" });
    werkBalkBij();
  };
  menuknop.addEventListener("click", () => zetMenu(menuknop.getAttribute("aria-expanded") !== "true"));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) zetMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuknop.getAttribute("aria-expanded") === "true") { zetMenu(false); menuknop.focus(); }
  });
  matchMedia("(min-width: 881px)").addEventListener("change", (e) => { if (e.matches) zetMenu(false); });

  /* ── Header krijgt een lijn na scrollen ── */
  const kop = document.querySelector(".kop");
  let gescrold = null;
  const opScroll = () => {
    const nu = scrollY > 8;
    if (nu !== gescrold) { gescrold = nu; kop.classList.toggle("is-gescrold", nu); }
  };
  addEventListener("scroll", opScroll, { passive: true });
  opScroll();

  /* ── Mobiel: bel- en kennismaakknop onderin, na de eerste schermhoogte ── */
  const balk = document.querySelector("[data-actiebalk]");
  const voet = document.querySelector(".voet");
  if (balk && voet && "IntersectionObserver" in window) {
    let voetInBeeld = false;
    werkBalkBij = () => {
      const toon = scrollY > innerHeight * 0.6 && !voetInBeeld && !html.classList.contains("menu-open");
      if (toon !== balk.classList.contains("is-zichtbaar")) balk.classList.toggle("is-zichtbaar", toon);
    };
    addEventListener("scroll", werkBalkBij, { passive: true });
    new IntersectionObserver(([e]) => { voetInBeeld = e.isIntersecting; werkBalkBij(); }).observe(voet);
    werkBalkBij();
  }

  /* ── Contactformulier: controleren, menscheck en versturen in de browser ── */
  const formulier = document.querySelector("[data-formulier]");
  if (formulier) {
    const status = formulier.querySelector("[data-status]");
    const regels = {
      "v-naam": (v) => v.trim() ? "" : "Vul uw naam in.",
      "v-email": (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Vul een geldig e-mailadres in, bijvoorbeeld naam@bedrijf.nl.",
      "v-bericht": (v) => v.trim().length >= 10 ? "" : "Schrijf in een paar woorden waar u hulp bij zoekt.",
    };
    const controleer = (id) => {
      const veld = document.getElementById(id);
      const melding = regels[id](veld.value);
      const fout = document.getElementById("fout-" + id.slice(2));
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

    // Komt de bezoeker van een dienstpagina? Dan staat die dienst al aangevinkt.
    const gekozen = new URLSearchParams(location.search).get("dienst");
    if (gekozen) {
      const vak = [...formulier.querySelectorAll("[data-sleutel]")].find((v) => v.dataset.sleutel === gekozen);
      if (vak) vak.checked = true;
    }

    // Menscheck: de puzzel zelf werkt met alleen HTML en CSS (de echte verstuurknop verschijnt pas
    // bij het juiste stukje). JavaScript voegt toe: andere volgorde per bezoek, en alleen een echte
    // klik of toets telt. Scripts die knoppen indrukken of het formulier direct versturen, worden genegeerd.
    formulier.noValidate = true;
    const geladen = Date.now();
    const tegels = formulier.querySelector("[data-tegels]");
    if (tegels) {
      const lijst = [...tegels.children];
      for (let i = lijst.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lijst[i], lijst[j]] = [lijst[j], lijst[i]];
      }
      lijst.forEach((t) => tegels.append(t));
    }
    let echteKeuze = false;
    let echteKlik = false;
    formulier.querySelectorAll('input[name="stukje"]').forEach((r) =>
      r.addEventListener("change", (e) => { echteKeuze = e.isTrusted; }));

    const velden = formulier.querySelector("[data-velden]");
    const bedankt = formulier.querySelector("[data-bedankt]");
    const verstuur = formulier.querySelector("[data-verstuur]");
    verstuur.addEventListener("click", (e) => { echteKlik = e.isTrusted; });
    const toonBedankt = () => {
      velden.hidden = true;
      bedankt.hidden = false;
      bedankt.focus();
      formulier.scrollIntoView({ block: "start" });
    };
    // Lukt versturen niet? Dan blijft alles ingevuld staan en kan de bezoeker het opnieuw proberen.
    const mislukt = () => {
      status.innerHTML = 'Versturen is niet gelukt. Uw gegevens staan er nog; probeer het over een minuut opnieuw. ' +
        'Lukt het dan nog niet? Bel of sms naar <a href="tel:+31628351290">06 28 35 12 90</a>.';
      status.classList.add("is-fout");
    };

    formulier.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fout = Object.keys(regels).filter((id) => !controleer(id));
      if (fout.length) { document.getElementById(fout[0]).focus(); status.textContent = ""; return; }
      const d = new FormData(formulier);
      d.set("_subject", `Projectaanvraag van ${d.get("naam").trim()}`);
      // Robotkenmerken: vangveld ingevuld, binnen een paar seconden klaar, niet via de echte knop,
      // of de keuze of klik kwam uit een script. Doe dan alsof het lukte en verstuur niets.
      const viaKnop = e.submitter === verstuur && verstuur.checkVisibility();
      const robot = d.get("_honey") || Date.now() - geladen < 4000 || !viaKnop || !echteKlik || !echteKeuze;
      echteKlik = false;
      if (robot) { toonBedankt(); return; }
      // Het adres staat alleen op de echte knop; met JavaScript via de /ajax/-variant
      const actie = verstuur.formAction.replace("formsubmit.co/", "formsubmit.co/ajax/");

      // Als JSON versturen: één veld per vraag, meerdere diensten samengevoegd
      const gegevens = {
        Naam: d.get("naam").trim(),
        email: d.get("email").trim(),
        Telefoon: d.get("telefoon").trim() || "niet ingevuld",
        Diensten: d.getAll("dienst").join(", ") || "niet ingevuld",
        Budget: d.get("budget") || "niet ingevuld",
        Bericht: d.get("bericht").trim(),
        _subject: d.get("_subject"),
        _template: "table",
        _captcha: "false",
        _blacklist: d.get("_blacklist"),
      };
      verstuur.disabled = true;
      verstuur.textContent = "Bezig met versturen...";
      status.textContent = "";
      status.classList.remove("is-fout");
      const stop = new AbortController();
      const wekker = setTimeout(() => stop.abort(), 20000);
      try {
        const antwoord = await fetch(actie, {
          method: "POST",
          body: JSON.stringify(gegevens),
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          signal: stop.signal,
        });
        const uitslag = await antwoord.json().catch(() => ({}));
        // FormSubmit meldt problemen (zoals een nog niet geactiveerd formulier) met success "false"
        if (!antwoord.ok || String(uitslag.success ?? "true") !== "true") throw new Error(uitslag.message || String(antwoord.status));
        toonBedankt();
      } catch {
        mislukt();
      } finally {
        clearTimeout(wekker);
        verstuur.disabled = false;
        verstuur.textContent = "Verstuur aanvraag";
      }
    });
  }

})();
