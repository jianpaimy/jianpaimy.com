/* ==========================================================================
   Janpai Trading Co., Limited — Global Site Script
   The single JS file for the whole site.
   Header / footer injection, SEO, JSON-LD, reveal observer, sprite loader,
   mobile nav, smooth scroll, news filter, form validation, back-to-top.
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------
     0. SITE CONFIG
     ------------------------------------------------------------------ */
  var CONFIG = {
    company: "Janpai Trading Co., Limited",
    address:
      "RM 5076, 5/F, YAU LEE CENTRE, NO. 45 HOI YUEN RD, KWUN TONG, HONG KONG",
    website: "jianpaimy.com",
    url: "https://jianpaimy.com/",
    emailSupport: "support@jianpaimy.com",
    emailAccount: "xuyangpei@jianpaimy.com",
    tagline: "International trade & supply chain",
    scope: [
      "International trade of general goods",
      "Merchandise procurement and distribution",
      "Brand promotion",
      "Business consultation and supporting supply chain services"
    ],
    nav: [
      { key: "home", label: "Home", href: "./" },
      { key: "services", label: "Services", href: "services.html" },
      { key: "culture", label: "Culture", href: "culture.html" },
      { key: "news", label: "News", href: "news.html" },
      { key: "contact", label: "Contact", href: "contact.html" }
    ]
  };

  /* Mascot emoji used only when the SVG sprite cannot be fetched. */
  var MASCOT_FALLBACK = {
    cat: "🐱",
    dog: "🐶",
    fox: "🦊",
    panda: "🐼",
    rabbit: "🐰",
    bear: "🐻",
    owl: "🦉",
    penguin: "🐧",
    smile: "😀",
    "heart-eyes": "😍",
    wink: "😉",
    "thumbs-up": "👍",
    party: "🎉",
    "rocket-cat": "🚀"
  };

  /* ------------------------------------------------------------------
     1. SEO CONFIG — one entry per route, applied on DOMContentLoaded
     ------------------------------------------------------------------ */
  var SEO = {
    "/": {
      title: "Janpai Trading Co., Limited | International Trade & Supply Chain",
      description:
        "Janpai Trading Co., Limited is a Hong Kong trading partner delivering international trade of general goods, merchandise procurement and distribution, brand promotion, and business consultation with supporting supply chain services.",
      canonical: "https://jianpaimy.com/",
      og: { type: "website", image: "https://jianpaimy.com/images/hero.png" },
      twitter: { card: "summary_large_image", image: "https://jianpaimy.com/images/hero.png" }
    },
    "/services.html": {
      title: "Services | Janpai Trading Co., Limited",
      description:
        "Core business scope and mobile management app: international trade of general goods, merchandise procurement and distribution, brand promotion, business consultation and supporting supply chain services.",
      canonical: "https://jianpaimy.com/services.html",
      og: { type: "website", image: "https://jianpaimy.com/images/app-phone.png" },
      twitter: { card: "summary_large_image", image: "https://jianpaimy.com/images/app-phone.png" }
    },
    "/culture.html": {
      title: "Culture | Janpai Trading Co., Limited",
      description:
        "Mission, vision, values and milestones of Janpai Trading Co., Limited — a Hong Kong team built on trust, compliance and long-term trade partnerships.",
      canonical: "https://jianpaimy.com/culture.html",
      og: { type: "website", image: "https://jianpaimy.com/images/news-1.png" },
      twitter: { card: "summary_large_image", image: "https://jianpaimy.com/images/news-1.png" }
    },
    "/news.html": {
      title: "News | Janpai Trading Co., Limited",
      description:
        "Company announcements, trade insights and market updates from Janpai Trading Co., Limited on international trade, procurement and supply chain services.",
      canonical: "https://jianpaimy.com/news.html",
      og: { type: "website", image: "https://jianpaimy.com/images/news-2.png" },
      twitter: { card: "summary_large_image", image: "https://jianpaimy.com/images/news-2.png" }
    },
    "/contact.html": {
      title: "Contact | Janpai Trading Co., Limited",
      description:
        "Contact Janpai Trading Co., Limited in Kwun Tong, Hong Kong for international trade, merchandise procurement and distribution, brand promotion and supply chain consultation.",
      canonical: "https://jianpaimy.com/contact.html",
      og: { type: "website", image: "https://jianpaimy.com/images/map.png" },
      twitter: { card: "summary_large_image", image: "https://jianpaimy.com/images/map.png" }
    },
    "/privacy.html": {
      title: "Privacy Policy | Janpai Trading Co., Limited",
      description:
        "How Janpai Trading Co., Limited collects, uses, shares and protects personal data on this website and in our Google Play / Apple App Store mobile management application.",
      canonical: "https://jianpaimy.com/privacy.html",
      og: { type: "article", image: "https://jianpaimy.com/images/hero.png" },
      twitter: { card: "summary", image: "https://jianpaimy.com/images/hero.png" }
    },
    "/terms.html": {
      title: "Terms of Service | Janpai Trading Co., Limited",
      description:
        "Terms governing use of the Janpai Trading Co., Limited website and mobile management application, including licensing, payments, third-party services and dispute resolution.",
      canonical: "https://jianpaimy.com/terms.html",
      og: { type: "article", image: "https://jianpaimy.com/images/hero.png" },
      twitter: { card: "summary", image: "https://jianpaimy.com/images/hero.png" }
    }
  };

  /* ------------------------------------------------------------------
     2. SMALL HELPERS
     ------------------------------------------------------------------ */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  }

  function icon(name, cls) {
    return '<svg class="ico ' + (cls || "") + '" aria-hidden="true"><use href="#' + name + '"></use></svg>';
  }

  function currentPath() {
    var p = window.location.pathname || "/";
    if (p === "" || p === "/index.html") return "/";
    return p;
  }

  function activeKey() {
    var p = currentPath();
    if (p === "/" || p === "/index.html") return "home";
    var file = p.substring(p.lastIndexOf("/") + 1);
    var found = "";
    CONFIG.nav.forEach(function (n) {
      if (n.href === file) found = n.key;
    });
    return found;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ------------------------------------------------------------------
     3. [复用-C] SHARED HEADER
     ------------------------------------------------------------------ */
  function injectHeader() {
    var host = document.getElementById("site-header");
    if (!host) return;
    var active = activeKey();

    var navHtml = CONFIG.nav.map(function (n) {
      var cls = "nav__link" + (n.key === active ? " is-active" : "");
      return '<a class="' + cls + '" href="' + n.href + '"' +
        (n.key === active ? ' aria-current="page"' : "") + ">" + n.label + "</a>";
    }).join("");

    var mobileHtml = CONFIG.nav.map(function (n) {
      var cls = "mobile-menu__link" + (n.key === active ? " is-active" : "");
      return '<li><a class="' + cls + '" href="' + n.href + '">' + n.label +
        icon("arrow-right") + "</a></li>";
    }).join("");

    host.classList.add("site-header");
    host.innerHTML =
      '<div class="container header-inner">' +
        '<a class="brand" href="./" aria-label="' + escapeHtml(CONFIG.company) + '">' +
          '<svg class="brand__mark" viewBox="0 0 24 24" aria-hidden="true"><use href="#logo"></use></svg>' +
          '<span><span class="brand__name">Janpai Trading</span>' +
          '<span class="brand__tag">' + escapeHtml(CONFIG.tagline) + "</span></span>" +
        "</a>" +
        '<nav class="nav" aria-label="Primary">' + navHtml + "</nav>" +
        '<div class="header-actions">' +
          '<a class="btn btn--sm header-cta" href="contact.html">Get in touch</a>' +
          '<button class="nav-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-menu">' +
            icon("menu") +
          "</button>" +
        "</div>" +
      "</div>";

    var menu = document.createElement("div");
    menu.className = "mobile-menu";
    menu.id = "mobile-menu";
    menu.innerHTML =
      '<div class="container">' +
        '<ul class="mobile-menu__list">' + mobileHtml + "</ul>" +
        '<div class="mobile-menu__cta">' +
          '<a class="btn btn--block" href="contact.html">Get in touch</a>' +
          '<a class="btn btn--ghost btn--block" href="services.html">Explore services</a>' +
        "</div>" +
      "</div>";
    document.body.appendChild(menu);
  }

  /* ------------------------------------------------------------------
     4. [复用-D] SHARED FOOTER
     ------------------------------------------------------------------ */
  function injectFooter() {
    var host = document.getElementById("site-footer");
    if (!host) return;
    var year = new Date().getFullYear();

    host.classList.add("site-footer");
    host.innerHTML =
      '<div class="container">' +
        '<div class="footer-grid">' +
          '<div class="footer-col">' +
            '<a class="footer-brand" href="./">' +
              '<svg class="brand__mark" viewBox="0 0 24 24" aria-hidden="true"><use href="#logo"></use></svg>' +
              "<span>Janpai Trading</span>" +
            "</a>" +
            '<p class="footer-about">' + escapeHtml(CONFIG.company) +
              " delivers international trade of general goods, merchandise procurement and distribution, " +
              "brand promotion, and business consultation with supporting supply chain services.</p>" +
          "</div>" +
          '<div class="footer-col">' +
            '<h4 class="footer-col__title">Explore</h4>' +
            '<ul class="footer-list">' +
              '<li><a href="./">' + icon("globe") + "Home</a></li>" +
              '<li><a href="services.html">' + icon("layers") + "Services</a></li>" +
              '<li><a href="culture.html">' + icon("users") + "Culture</a></li>" +
              '<li><a href="news.html">' + icon("chart") + "News</a></li>" +
              '<li><a href="contact.html">' + icon("mail") + "Contact</a></li>" +
            "</ul>" +
          "</div>" +
          '<div class="footer-col">' +
            '<h4 class="footer-col__title">Company</h4>' +
            '<p class="footer-legal-text"><strong>' + escapeHtml(CONFIG.company) + "</strong>" +
              escapeHtml(CONFIG.address) + "</p>" +
          "</div>" +
          '<div class="footer-col">' +
            '<h4 class="footer-col__title">Contact</h4>' +
            '<ul class="footer-list">' +
              '<li><a href="mailto:' + CONFIG.emailSupport + '">' + icon("mail") + CONFIG.emailSupport + "</a></li>" +
              '<li><a href="mailto:' + CONFIG.emailAccount + '">' + icon("briefcase") + CONFIG.emailAccount + "</a></li>" +
              '<li><a href="https://' + CONFIG.website + '">' + icon("globe") + CONFIG.website + "</a></li>" +
            "</ul>" +
            '<h4 class="footer-col__title mt-5">Legal</h4>' +
            '<ul class="footer-list">' +
              '<li><a href="privacy.html">' + icon("shield") + "Privacy Policy</a></li>" +
              '<li><a href="terms.html">' + icon("briefcase") + "Terms of Service</a></li>" +
            "</ul>" +
          "</div>" +
        "</div>" +
        '<div class="footer-bottom">' +
          "<span>&copy; " + year + " " + escapeHtml(CONFIG.company) + ". All rights reserved.</span>" +
          '<span class="footer-bottom__links">' +
            '<a href="privacy.html">Privacy Policy</a>' +
            '<a href="terms.html">Terms of Service</a>' +
            '<a href="https://' + CONFIG.website + '">' + CONFIG.website + "</a>" +
          "</span>" +
        "</div>" +
      "</div>" +
      '<span class="footer-mascot" data-mascot="panda" aria-hidden="true"></span>';
  }

  /* ------------------------------------------------------------------
     5. [复用-F] SEO APPLICATION + JSON-LD
     ------------------------------------------------------------------ */
  function setMeta(selector, attr, value) {
    var el = $(selector);
    if (!el) {
      el = document.createElement("meta");
      var m = selector.match(/^meta\[([a-z]+)="([^"]+)"\]$/);
      if (m) el.setAttribute(m[1], m[2]);
      el.setAttribute(attr, value);
      document.head.appendChild(el);
      return;
    }
    el.setAttribute(attr, value);
  }

  function applySEO() {
    var path = currentPath();
    var conf = SEO[path];
    document.documentElement.setAttribute("lang", "en");
    if (!conf) return;

    document.title = conf.title;

    var desc = $('meta[name="description"]');
    if (desc) desc.setAttribute("content", conf.description);
    else setMeta('meta[name="description"]', "content", conf.description);

    var canon = $('link[rel="canonical"]');
    if (canon) canon.setAttribute("href", conf.canonical);
    else {
      canon = document.createElement("link");
      canon.setAttribute("rel", "canonical");
      canon.setAttribute("href", conf.canonical);
      document.head.appendChild(canon);
    }

    setMeta('meta[property="og:title"]', "content", conf.title);
    setMeta('meta[property="og:description"]', "content", conf.description);
    setMeta('meta[property="og:url"]', "content", conf.canonical);
    setMeta('meta[property="og:type"]', "content", conf.og.type);
    setMeta('meta[property="og:image"]', "content", conf.og.image);
    setMeta('meta[property="og:site_name"]', "content", CONFIG.company);
    setMeta('meta[property="og:locale"]', "content", "en_HK");
    setMeta('meta[name="twitter:card"]', "content", conf.twitter.card);
    setMeta('meta[name="twitter:title"]', "content", conf.title);
    setMeta('meta[name="twitter:description"]', "content", conf.description);
    setMeta('meta[name="twitter:image"]', "content", conf.twitter.image);
  }

  function injectJSONLD() {
    var data = {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: CONFIG.company,
      alternateName: "Janpai Trading",
      url: CONFIG.url,
      email: CONFIG.emailSupport,
      description:
        "Hong Kong based trading company providing international trade of general goods, merchandise procurement and distribution, brand promotion, and business consultation and supporting supply chain services.",
      address: {
        "@type": "PostalAddress",
        streetAddress: "RM 5076, 5/F, YAU LEE CENTRE, NO. 45 HOI YUEN RD",
        addressLocality: "Kwun Tong",
        addressRegion: "Hong Kong",
        addressCountry: "HK",
        postalCode: ""
      },
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "business support",
          email: CONFIG.emailSupport,
          availableLanguage: ["English", "Chinese"]
        },
        {
          "@type": "ContactPoint",
          contactType: "key accounts",
          email: CONFIG.emailAccount,
          availableLanguage: ["English", "Chinese"]
        }
      ],
      sameAs: [
        "https://www.linkedin.com/company/jianpai-trading",
        "https://www.facebook.com/jianpaitrading",
        "https://www.instagram.com/jianpai.trading"
      ]
    };

    var script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(data, null, 2);
    document.head.appendChild(script);
  }

  /* ------------------------------------------------------------------
     6. [复用-E] SPRITE LOADER
     ------------------------------------------------------------------ */
  function loadSprite() {
    var hosts = $$("[data-mascot]");

    function fallback() {
      hosts.forEach(function (el) {
        var key = el.getAttribute("data-mascot");
        el.textContent = MASCOT_FALLBACK[key] || "✨";
        el.classList.add("mascot", "mascot--fallback");
        el.removeAttribute("data-mascot");
      });
      if (window.console && console.warn) {
        console.warn("[mavis] images/sprite.svg could not be loaded — emoji fallback used.");
      }
    }

    function mount(text) {
      var holder = document.createElement("div");
      holder.innerHTML = text;
      var svg = holder.querySelector("svg");
      if (!svg) { fallback(); return; }
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      document.body.appendChild(svg);

      hosts.forEach(function (el) {
        var id = el.getAttribute("data-mascot");
        var cls = (el.getAttribute("class") || "") + " mascot";
        el.className = cls;
        el.removeAttribute("data-mascot");
        el.innerHTML =
          '<svg class="mascot" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
          '<use href="#' + id + '"></use></svg>';
      });
    }

    if (!window.fetch) { fallback(); return; }
    fetch("images/sprite.svg")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(mount)
      .catch(fallback);
  }

  /* ------------------------------------------------------------------
     7. [复用-G] REVEAL OBSERVER
     ------------------------------------------------------------------ */
  function initReveal() {
    var targets = $$(".reveal, .stagger");
    if (!targets.length) return;

    var pending = targets.slice();

    function show(el) {
      el.classList.add("in");
      var i = pending.indexOf(el);
      if (i > -1) pending.splice(i, 1);
    }

    /* Manual sweep — guarantees content can never stay permanently hidden,
       even if the observer never fires (restored scroll, headless capture,
       throttled background tab). */
    function sweep() {
      var vh = window.innerHeight || document.documentElement.clientHeight;
      pending.slice().forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < vh * 0.94 && r.bottom > 0) show(el);
      });
    }

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            show(entry.target);
            io.unobserve(entry.target);
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
      );
      targets.forEach(function (el) { io.observe(el); });
    } else {
      targets.forEach(function (el) { show(el); });
    }

    var queued = false;
    function onScroll() {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(function () {
        queued = false;
        sweep();
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("load", function () {
      setTimeout(sweep, 60);
      setTimeout(sweep, 600);
      setTimeout(sweep, 2000);
    });
    sweep();
  }

  /* ------------------------------------------------------------------
     8. NAVIGATION, SCROLL, BACK TO TOP
     ------------------------------------------------------------------ */
  function initNav() {
    var toggle = $(".nav-toggle");
    var menu = document.getElementById("mobile-menu");
    if (toggle && menu) {
      toggle.addEventListener("click", function () {
        var open = menu.classList.toggle("is-open");
        document.body.classList.toggle("is-locked", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        toggle.innerHTML = icon(open ? "close" : "menu");
      });

      $$(".mobile-menu__link", menu).forEach(function (link) {
        link.addEventListener("click", function () {
          menu.classList.remove("is-open");
          document.body.classList.remove("is-locked");
          toggle.setAttribute("aria-expanded", "false");
          toggle.innerHTML = icon("menu");
        });
      });
    }

    var header = $(".site-header");
    var onScroll = function () {
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 12);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    $$('a[href^="#"]').forEach(function (link) {
      link.addEventListener("click", function (e) {
        var id = link.getAttribute("href");
        if (!id || id === "#") return;
        var target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        var top = target.getBoundingClientRect().top + window.scrollY - 90;
        window.scrollTo({ top: top, behavior: "smooth" });
      });
    });

    var top = document.createElement("button");
    top.className = "back-to-top";
    top.type = "button";
    top.setAttribute("aria-label", "Back to top");
    top.innerHTML = icon("arrow-up");
    top.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    document.body.appendChild(top);
    window.addEventListener(
      "scroll",
      function () {
        top.classList.toggle("is-visible", window.scrollY > 520);
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------
     9. NEWS FILTER
     ------------------------------------------------------------------ */
  function initNewsFilter() {
    var buttons = $$("[data-filter]");
    var cards = $$("[data-category]");
    if (!buttons.length || !cards.length) return;

    var empty = $("#news-empty");

    function apply(filter) {
      var shown = 0;
      cards.forEach(function (card) {
        var cat = card.getAttribute("data-category");
        var match = filter === "all" || cat === filter;
        card.classList.toggle("is-hidden", !match);
        if (match) shown++;
      });
      if (empty) empty.classList.toggle("is-hidden", shown !== 0);
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("is-active");
        btn.setAttribute("aria-pressed", "true");
        apply(btn.getAttribute("data-filter"));
      });
    });
  }

  /* ------------------------------------------------------------------
     10. CONTACT FORM VALIDATION
     ------------------------------------------------------------------ */
  function initForm() {
    var form = $("#contact-form");
    if (!form) return;

    var status = $("#form-status");
    var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function fieldError(input, message) {
      var wrap = input.closest(".field");
      if (!wrap) return;
      wrap.classList.add("has-error");
      var err = wrap.querySelector(".field__error");
      if (err) err.textContent = message;
      input.setAttribute("aria-invalid", "true");
    }

    function clearError(input) {
      var wrap = input.closest(".field");
      if (!wrap) return;
      wrap.classList.remove("has-error");
      input.removeAttribute("aria-invalid");
    }

    $$("input, textarea", form).forEach(function (input) {
      input.addEventListener("input", function () { clearError(input); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var valid = true;
      var name = form.elements.name;
      var email = form.elements.email;
      var message = form.elements.message;
      var consent = form.elements.consent;

      if (!name.value.trim()) { fieldError(name, "Please tell us your name."); valid = false; }
      if (!emailRe.test(email.value.trim())) { fieldError(email, "Please enter a valid email address."); valid = false; }
      if (message.value.trim().length < 10) { fieldError(message, "Please add a little more detail (10+ characters)."); valid = false; }
      if (consent && !consent.checked) { valid = false; if (status) { status.className = "form-status form-status--error is-visible"; status.textContent = "Please accept the privacy policy and terms of service to continue."; } }

      if (!valid) {
        if (status && !consent) {
          status.className = "form-status form-status--error is-visible";
          status.textContent = "Please review the highlighted fields and try again.";
        }
        return;
      }

      if (status) {
        status.className = "form-status form-status--success is-visible";
        status.innerHTML =
          "Thank you, " + escapeHtml(name.value.trim()) + " — your message is ready. " +
          "Our team replies to " + escapeHtml(CONFIG.emailSupport) + " within one business day. " +
          "For urgent requests, email us directly at " +
          '<a href="mailto:' + CONFIG.emailSupport + '">' + CONFIG.emailSupport + "</a>.";
      }
      /* clear any stale error styling left over from a previous submit */
      $$(".field", form).forEach(function (field) { field.classList.remove("has-error"); });
      form.reset();
    });
  }

  /* ------------------------------------------------------------------
     11. BOOT
     ------------------------------------------------------------------ */
  function boot() {
    injectHeader();
    injectFooter();
    applySEO();
    injectJSONLD();
    loadSprite();
    initReveal();
    initNav();
    initNewsFilter();
    initForm();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
