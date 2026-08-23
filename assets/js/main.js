(() => {
  const WA_NUMBER = "905354069806";
  const TEAM = {
    adalettin: { n: "905354069806", name: "Adalettin Ürküt" },
    deniz: { n: "905308217414", name: "Deniz \u00dcrk\u00fct" },
    batuhan: { n: "905537317414", name: "Batuhan \u00dcrk\u00fct" },
  };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const waUrl = (text) =>
    `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
  const defaultMsg =
    "Merhaba Salon Deniz, randevu almak istiyorum. Uygun saatinizi payla\u015f\u0131r m\u0131s\u0131n\u0131z?";

  window.SalonDeniz = {
    WA_NUMBER,
    waUrl,
    defaultMsg,
    TEAM,
    openWhatsApp(text = defaultMsg, number = WA_NUMBER) {
      window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    },
  };

  const preloader = $("#preloader");
  const hidePreloader = () => {
    if (!preloader) return;
    preloader.classList.add("is-done");
    document.body.classList.remove("is-loading");
    setTimeout(() => preloader.remove(), 320);
  };
  if (document.readyState === "complete") setTimeout(hidePreloader, 180);
  else window.addEventListener("load", () => setTimeout(hidePreloader, 180));
  setTimeout(hidePreloader, 900);

  const header = $("#site-header");
  const onScrollHeader = () => {
    header?.classList.toggle("is-scrolled", window.scrollY > 24);
  };
  onScrollHeader();
  window.addEventListener("scroll", onScrollHeader, { passive: true });

  const burger = $("#nav-toggle");
  burger?.addEventListener("click", () => {
    const open = document.body.classList.toggle("nav-open");
    burger.setAttribute("aria-expanded", String(open));
  });
  $$(".mobile-nav a, .nav-links a").forEach((a) => {
    a.addEventListener("click", () => {
      document.body.classList.remove("nav-open");
      burger?.setAttribute("aria-expanded", "false");
    });
  });

  $$("[data-year]").forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  const istanbulParts = (date = new Date()) => {
    const bag = {};
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Istanbul",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .forEach((p) => {
        if (p.type !== "literal") bag[p.type] = p.value;
      });
    return bag;
  };

  const setOpenState = () => {
    const parts = istanbulParts();
    const hour = Number(parts.hour ?? 0);
    const minute = Number(parts.minute ?? 0);
    const mins = hour * 60 + minute;
    const sunday = parts.weekday === "Sun";
    const open = !sunday && mins >= 9 * 60 && mins < 21 * 60;
    const closedHint = sunday || (parts.weekday === "Sat" && mins >= 21 * 60)
      ? "<span></span> \u015eu an kapal\u0131y\u0131z \u2014 Pazartesi 09:00\u2019da a\u00e7\u0131l\u0131r"
      : "<span></span> \u015eu an kapal\u0131y\u0131z \u2014 09:00\u2019da a\u00e7\u0131l\u0131r";
    $$("[data-open-state]").forEach((el) => {
      el.dataset.state = open ? "open" : "closed";
      el.innerHTML = open ? "<span></span> \u015eu an a\u00e7\u0131\u011f\u0131z" : closedHint;
    });
  };
  setOpenState();
  setInterval(setOpenState, 60000);

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
  );
  $$("[data-reveal]").forEach((el) => io.observe(el));
  setTimeout(() => $$("[data-reveal]").forEach((el) => el.classList.add("is-in")), 600);

  $$("[data-wa]").forEach((el) => {
    el.addEventListener("click", (ev) => {
      const custom = el.getAttribute("data-wa") || defaultMsg;
      if (el.tagName === "A") {
        el.setAttribute("href", waUrl(custom));
        return;
      }
      ev.preventDefault();
      window.SalonDeniz.openWhatsApp(custom);
    });
    if (el.tagName === "A") el.setAttribute("href", waUrl(el.getAttribute("data-wa") || defaultMsg));
  });

  const widget = $("#wa-widget");
  const launcher = $("#wa-launcher");
  launcher?.addEventListener("click", () => {
    widget?.classList.toggle("is-open");
    launcher.classList.toggle("is-open");
  });
  $("#wa-widget-close")?.addEventListener("click", () => {
    widget?.classList.remove("is-open");
    launcher?.classList.remove("is-open");
  });

  const form = $("#randevu-form");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const hizmetler = [...form.querySelectorAll('input[name="hizmet"]:checked')].map((el) => el.value);
    const picks = form.querySelector(".svc-picks");
    const err = $("#hizmet-err");
    if (!hizmetler.length) {
      picks?.classList.add("is-err");
      if (err) err.hidden = false;
      picks?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    picks?.classList.remove("is-err");
    if (err) err.hidden = true;
    const usta = TEAM[data.usta] || { n: WA_NUMBER, name: data.usta || "-" };
    const msg = [
      "Merhaba Salon Deniz, randevu talebim:",
      "* Ad: " + (data.ad || "-"),
      "* Telefon: " + (data.telefon || "-"),
      "* Usta: " + usta.name,
      "* Hizmet: " + hizmetler.join(", "),
      "* Tarih: " + (data.tarih || "-"),
      "* Saat: " + (data.saat || "-"),
      data.not ? "* Not: " + data.not : "",
    ]
      .filter(Boolean)
      .join("\n");
    window.SalonDeniz.openWhatsApp(msg, usta.n);
  });
  form?.querySelector(".svc-picks")?.addEventListener("change", () => {
    form.querySelector(".svc-picks")?.classList.remove("is-err");
    const err = $("#hizmet-err");
    if (err) err.hidden = true;
  });

  const ymdLocal = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  };
  const nextOpenDate = (from = new Date()) => {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    while (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d;
  };
  const dateInput = form?.querySelector('[name="tarih"]');
  if (dateInput) {
    const openDay = nextOpenDate();
    const iso = ymdLocal(openDay);
    dateInput.setAttribute("min", iso);
    if (!dateInput.value) dateInput.value = iso;
    dateInput.addEventListener("change", () => {
      if (!dateInput.value) return;
      const [y, m, day] = dateInput.value.split("-").map(Number);
      const picked = new Date(y, m - 1, day);
      if (picked.getDay() === 0) {
        dateInput.value = ymdLocal(nextOpenDate(new Date(y, m - 1, day + 1)));
      }
    });
  }

  const filters = $$("[data-filter]");
  const cards = $$("[data-model]");
  filters.forEach((btn) => {
    btn.addEventListener("click", () => {
      filters.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const key = btn.dataset.filter;
      cards.forEach((card) => {
        const show = key === "hepsi" || card.dataset.model.split(" ").includes(key);
        card.classList.toggle("is-hidden", !show);
      });
    });
  });

  $$("[data-model-wa]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const name = btn.dataset.modelWa;
      window.SalonDeniz.openWhatsApp(
        "Merhaba Salon Deniz, \"" + name + "\" modelini yapt\u0131rmak istiyorum. Uygun randevu saatinizi yazar m\u0131s\u0131n\u0131z?"
      );
    });
  });

  const lb = $("#lightbox");
  const lbImg = $("#lightbox-img");
  const openLb = (src, alt) => {
    if (!lb || !lbImg) return;
    lbImg.src = src;
    lbImg.alt = alt || "";
    lb.classList.add("is-open");
    document.body.style.overflow = "hidden";
  };
  const closeLb = () => {
    lb?.classList.remove("is-open");
    document.body.style.overflow = "";
  };
  $$("[data-lightbox]").forEach((el) => {
    el.addEventListener("click", () => openLb(el.dataset.lightbox || el.src, el.alt));
  });
  lb?.addEventListener("click", (e) => {
    if (e.target === lb || e.target.closest("[data-lb-close]")) closeLb();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeLb();
      document.body.classList.remove("nav-open");
    }
  });

  const dockLinks = document.querySelectorAll(".app-dock a[href^='#']");
  const markDock = () => {
    const id = (location.hash || "#ust").slice(1);
    dockLinks.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + id));
  };
  window.addEventListener("hashchange", markDock);
  markDock();
})();
