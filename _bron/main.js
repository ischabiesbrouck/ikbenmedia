// IkBenMedia: interactie, zonder frameworks.
(() => {
  const html = document.documentElement;
  const minderBeweging = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fijneMuis = matchMedia("(hover: hover) and (pointer: fine)").matches;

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

  /* ── Verschijnen bij scrollen ── */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !minderBeweging) {
    const io = new IntersectionObserver((items) => {
      for (const item of items) {
        if (!item.isIntersecting) continue;
        item.target.classList.add("is-in");
        io.unobserve(item.target);
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    reveals.forEach((el) => {
      const broertjes = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
      el.style.setProperty("--vertraging", `${Math.min(Math.max(broertjes.indexOf(el), 0), 5) * 0.07}s`);
      io.observe(el);
    });
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  /* ── Header krijgt een achtergrond na scrollen ── */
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

  /* ── Diensten: een beeld zweeft mee met de muis ── */
  const zweef = document.querySelector("[data-zweefbeeld]");
  if (zweef && fijneMuis && !minderBeweging) {
    const img = zweef.querySelector("img");
    let x = 0, y = 0, doelX = 0, doelY = 0, loopt = 0;
    const volg = () => {
      x += (doelX - x) * 0.16; y += (doelY - y) * 0.16;
      zweef.style.translate = `${x}px ${y}px`;
      loopt = Math.abs(doelX - x) + Math.abs(doelY - y) > 0.5 ? requestAnimationFrame(volg) : 0;
    };
    document.querySelectorAll("[data-voorbeeld]").forEach((a) => {
      a.addEventListener("pointerenter", (e) => {
        if (img.getAttribute("src") !== a.dataset.voorbeeld) img.src = a.dataset.voorbeeld;
        if (!zweef.classList.contains("is-zichtbaar")) { x = doelX = e.clientX + 150; y = doelY = e.clientY; zweef.style.translate = `${x}px ${y}px`; }
        zweef.classList.add("is-zichtbaar");
      });
      a.addEventListener("pointermove", (e) => {
        doelX = e.clientX + 150; doelY = e.clientY;
        if (!loopt) loopt = requestAnimationFrame(volg);
      });
      a.addEventListener("pointerleave", () => zweef.classList.remove("is-zichtbaar"));
    });
    addEventListener("scroll", () => zweef.classList.remove("is-zichtbaar"), { passive: true });
  }

  /* ── Footer: letters worden breder en zwaarder rond de muis ── */
  const golf = document.querySelector(".golf");
  if (golf && !minderBeweging) {
    // Vaste regels (de <br> in de HTML), letters per woord gegroepeerd.
    // Zo verspringt de tekst niet als de letters breder en smaller worden.
    const regels = golf.innerHTML.split(/<br\s*\/?>/i).map((r) => r.replace(/<[^>]*>/g, "").trim());
    golf.textContent = "";
    const wrapper = document.createElement("span");
    wrapper.setAttribute("aria-hidden", "true");
    const letters = [];
    regels.forEach((regel, n) => regel.split(/\s+/).forEach((woord, w) => {
      if (n && !w) wrapper.appendChild(document.createElement("br"));
      else if (w) wrapper.appendChild(document.createTextNode(" "));
      const woordSpan = document.createElement("span");
      woordSpan.className = "woord";
      [...woord].forEach((teken) => {
        const s = document.createElement("span");
        s.className = "letter";
        s.textContent = teken;
        woordSpan.appendChild(s);
        letters.push(s);
      });
      wrapper.appendChild(woordSpan);
    }));
    golf.appendChild(wrapper);

    let muisX = null, raf = 0, t0 = performance.now(), zichtbaar = false, middens = [];
    const meet = () => { middens = letters.map((l) => { const r = l.getBoundingClientRect(); return r.left + r.width / 2; }); };
    const teken = (nu) => {
      raf = 0;
      if (!zichtbaar) return;
      letters.forEach((l, i) => {
        const k = muisX !== null
          ? Math.max(0, 1 - Math.abs(middens[i] - muisX) / 260)
          : (Math.sin((nu - t0) / 700 - i * 0.35) + 1) / 2 * 0.55;
        l.style.fontVariationSettings = `"wdth" ${(78 + k * 47).toFixed(1)}, "wght" ${(500 + k * 400).toFixed(0)}`;
      });
      if (muisX === null) raf = requestAnimationFrame(teken);
    };
    const start = () => { if (!raf) raf = requestAnimationFrame(teken); };
    if (fijneMuis) {
      golf.addEventListener("pointerenter", meet);
      golf.addEventListener("pointermove", (e) => { muisX = e.clientX; start(); });
      golf.addEventListener("pointerleave", () => { muisX = null; start(); });
    }
    new IntersectionObserver(([e]) => { zichtbaar = e.isIntersecting; if (zichtbaar) start(); }).observe(golf);
  }

  /* ── Contactformulier: controleren en als e-mail openen ── */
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

    // Menscheck: schuif het ruitje van het logo terug. Elke bezoek een andere plek,
    // het schuifje begint altijd een flink eind ervandaan. Alleen echte invoer telt.
    const geladen = Date.now();
    const check = formulier.querySelector("[data-menscheck]");
    let mensOk = () => true;
    if (check) {
      const schuif = check.querySelector("[data-schuif]");
      const stuk = check.querySelector("[data-stuk]");
      const melding = check.querySelector("[data-mensstatus]");
      const fout = document.getElementById("fout-mens");
      const doel = 15 + Math.round(Math.random() * 70);
      const start = doel > 50 ? doel - 32 - Math.round(Math.random() * 10) : doel + 32 + Math.round(Math.random() * 10);
      let echteInvoer = 0;
      schuif.value = String(start);
      const teken = () => {
        const v = Number(schuif.value);
        const verschil = v - doel;
        const heel = Math.abs(verschil) <= 2 && echteInvoer > 1;
        const dx = heel ? 0 : verschil * 1.6;
        const dy = heel ? 0 : Math.min(Math.abs(verschil), 20) * -1.2;
        stuk.style.transform = `translate(${dx}px, ${dy}px)`;
        check.classList.toggle("is-heel", heel);
        schuif.setAttribute("aria-valuetext", heel ? "Op zijn plek" : verschil < 0 ? "Te ver naar links" : "Te ver naar rechts");
        melding.textContent = heel ? "Dank u. Het logo is weer heel." : Math.abs(verschil) <= 10 && echteInvoer ? "Bijna..." : "Het logo mist nog een stukje.";
        if (heel) { fout.hidden = true; fout.textContent = ""; }
        return heel;
      };
      schuif.addEventListener("input", (e) => { if (e.isTrusted) echteInvoer++; teken(); });
      // Bij loslaten netjes vastklikken
      schuif.addEventListener("change", () => { if (teken()) schuif.value = String(doel); });
      teken();
      mensOk = () => {
        const heel = teken();
        if (!heel) {
          fout.textContent = "Zet eerst het logo in elkaar: schuif het ruitje op zijn plek.";
          fout.hidden = false;
        }
        return heel;
      };
    }

    const velden = formulier.querySelector("[data-velden]");
    const bedankt = formulier.querySelector("[data-bedankt]");
    const verstuur = formulier.querySelector("[data-verstuur]");
    const toonBedankt = () => {
      velden.hidden = true;
      bedankt.hidden = false;
      bedankt.focus();
      formulier.scrollIntoView({ block: "start" });
    };
    const perMail = (d) => {
      const diensten = d.getAll("dienst");
      const tekst = [
        `Naam: ${d.get("naam").trim()}`,
        `E-mail: ${d.get("email").trim()}`,
        `Telefoon: ${d.get("telefoon").trim() || "niet ingevuld"}`,
        `Diensten: ${diensten.length ? diensten.join(", ") : "niet ingevuld"}`,
        `Budget: ${d.get("budget") || "niet ingevuld"}`,
        "",
        d.get("bericht").trim(),
      ].join("\n");
      location.href = `mailto:ischa.biesbrouck@gmail.com?subject=${encodeURIComponent(d.get("_subject"))}&body=${encodeURIComponent(tekst)}`;
      status.textContent = "Uw e-mailprogramma opent nu met het bericht. Druk daar op verzenden. Opent er niets? Bel of sms dan naar 06 28 35 12 90, of mail naar ischa.biesbrouck@gmail.com.";
    };

    formulier.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fout = Object.keys(regels).filter((id) => !controleer(id));
      if (fout.length) { document.getElementById(fout[0]).focus(); status.textContent = ""; return; }
      if (!mensOk()) { formulier.querySelector("[data-schuif]").focus(); status.textContent = ""; return; }
      const d = new FormData(formulier);
      d.set("_subject", `Projectaanvraag van ${d.get("naam").trim()}`);
      // Vangveld ingevuld of in een paar seconden ingevuld: vrijwel zeker een robot. Doe alsof het lukte.
      if (d.get("_honey") || Date.now() - geladen < 4000) { toonBedankt(); return; }
      const actie = formulier.dataset.actie;
      if (!actie) { perMail(d); return; }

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
      };
      verstuur.disabled = true;
      status.textContent = "Bezig met versturen...";
      try {
        const antwoord = await fetch(actie, {
          method: "POST",
          body: JSON.stringify(gegevens),
          headers: { "Content-Type": "application/json", Accept: "application/json" },
        });
        const uitslag = await antwoord.json().catch(() => ({}));
        // FormSubmit meldt problemen (zoals een nog niet geactiveerd formulier) met success "false"
        if (!antwoord.ok || String(uitslag.success ?? "true") !== "true") throw new Error(uitslag.message || String(antwoord.status));
        status.textContent = "";
        toonBedankt();
      } catch {
        verstuur.disabled = false;
        perMail(d);
      }
    });
  }

  /* ── Het logo als mozaïek van blokjes (SVG, licht en scherp) ── */
  const mozaieken = document.querySelectorAll("[data-mozaiek]");
  if (!mozaieken.length) return;

  const LOGO = [
    [[270, 88], [350, 148], [270, 206], [190, 148]],
    [[135, 145], [270, 246], [405, 145], [405, 350], [360, 386], [360, 240], [270, 306], [180, 240], [180, 386], [135, 350]],
    [[212, 353], [270, 394], [328, 353], [328, 410], [270, 450], [212, 410]],
  ];
  const binnen = (x, y, poly) => {
    let in_ = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) in_ = !in_;
    }
    return in_;
  };
  const STAP = 13, MAAT = 11.2, NS = "http://www.w3.org/2000/svg";

  // Pas na de eerste weergave opbouwen, zodat de pagina zo snel mogelijk in beeld staat
  // (met een korte timer als terugval, voor tabbladen die niet tekenen)
  const naEersteBeeld = (fn) => {
    let klaar = false;
    const doe = () => { if (!klaar) { klaar = true; fn(); } };
    requestAnimationFrame(() => setTimeout(doe, 0));
    setTimeout(doe, 150);
  };

  mozaieken.forEach((svg) => naEersteBeeld(() => {
    const blokjes = [];
    const frag = document.createDocumentFragment();
    for (let y = 82; y < 456; y += STAP) {
      for (let x = 128; x < 412; x += STAP) {
        const cx = x + STAP / 2, cy = y + STAP / 2;
        if (!LOGO.some((p) => binnen(cx, cy, p))) continue;
        const r = document.createElementNS(NS, "rect");
        r.setAttribute("x", (cx - MAAT / 2).toFixed(1));
        r.setAttribute("y", (cy - MAAT / 2).toFixed(1));
        r.setAttribute("width", MAAT);
        r.setAttribute("height", MAAT);
        frag.appendChild(r);
        blokjes.push({ el: r, cx, cy, weg: false });
      }
    }
    svg.replaceChildren(frag);
    if (minderBeweging) return;

    let los = false;
    const verspreid = (kracht) => {
      los = true;
      svg.classList.add("is-los");
      for (const b of blokjes) {
        const hoek = Math.random() * Math.PI * 2;
        const afstand = (50 + Math.random() * 170) * kracht;
        b.el.style.transitionDelay = `${(Math.random() * 0.12).toFixed(2)}s`;
        b.el.style.transform = `translate(${(Math.cos(hoek) * afstand).toFixed(1)}px, ${(Math.sin(hoek) * afstand).toFixed(1)}px) rotate(${((Math.random() - 0.5) * 200).toFixed(0)}deg)`;
        b.weg = true;
      }
    };
    const bouwOp = () => {
      for (const b of blokjes) {
        b.el.style.transitionDelay = `${(((b.cy - 82) / 374) * 0.55 + Math.random() * 0.25).toFixed(2)}s`;
        b.el.style.transform = "";
        b.weg = false;
      }
      setTimeout(() => {
        los = false;
        svg.classList.remove("is-los");
        blokjes.forEach((b) => { b.el.style.transitionDelay = ""; });
      }, 1900);
    };

    // Begint uit elkaar en valt in elkaar zodra het in beeld komt
    svg.classList.add("geen-overgang");
    verspreid(svg.dataset.start === "los" ? 1.2 : 0.7);
    svg.getBoundingClientRect();
    svg.classList.remove("geen-overgang");
    if (svg.dataset.start !== "los") {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        naEersteBeeld(bouwOp);
      });
      io.observe(svg);
    }

    // Blokjes wijken voor de muis
    if (fijneMuis) {
      const geraakt = new Set();
      svg.addEventListener("pointermove", (e) => {
        if (los) return;
        const m = svg.getScreenCTM();
        if (!m) return;
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
        for (const b of blokjes) {
          const dx = b.cx - p.x, dy = b.cy - p.y, d = Math.hypot(dx, dy);
          if (d < 58) {
            const k = (1 - d / 58) ** 2 * 30;
            b.el.style.transform = `translate(${((dx / (d || 1)) * k).toFixed(1)}px, ${((dy / (d || 1)) * k).toFixed(1)}px)`;
            b.el.classList.add("is-dichtbij");
            geraakt.add(b);
          } else if (geraakt.has(b)) {
            b.el.style.transform = "";
            b.el.classList.remove("is-dichtbij");
            geraakt.delete(b);
          }
        }
      });
      svg.addEventListener("pointerleave", () => {
        geraakt.forEach((b) => { b.el.style.transform = ""; b.el.classList.remove("is-dichtbij"); });
        geraakt.clear();
      });
    }

    const figuur = svg.closest("figure");
    figuur.querySelector("[data-schud]")?.addEventListener("click", () => {
      verspreid(1);
      setTimeout(bouwOp, 1100);
    });
    figuur.querySelector("[data-heel]")?.addEventListener("click", (e) => {
      bouwOp();
      e.currentTarget.textContent = "Het logo is weer heel";
    });
  }));
})();
