/** BayStay 灣宿指南 — Curated GBA Food Guide renderer */
(function () {
  "use strict";

  const FOOD_CACHE_V = "20261212b";

  const FOOD_CITIES = [
    {
      key: "macau",
      label: "澳門",
      en: "MACAU",
      tagline: "從路環老字號葡撻、氹仔官也街水蟹粥，到半島老城竹昇麵與傳統葡國菜。",
    },
    {
      key: "hongkong",
      label: "香港",
      en: "HONG KONG",
      tagline: "中環百年茶室與炭燒燒鵝、灣仔星級燒味，到佐敦冰室與深水埗手工點心。",
    },
    {
      key: "guangzhou",
      label: "廣州",
      en: "GUANGZHOU",
      tagline: "西關百年茶樓與嶺南園林酒家，一盅兩件之間細味食在廣州的底蘊。",
    },
    {
      key: "shenzhen",
      label: "深圳",
      en: "SHENZHEN",
      tagline: "清甜椰子雞、潮汕鮮切牛肉火鍋，配搭福田與南山商圈新老粵菜茶樓。",
    },
    {
      key: "zhuhai",
      label: "珠海",
      en: "ZHUHAI",
      tagline: "情侶路野狸島臨海畫舫、拱北老牌海鮮酒家，與灣仔現挑現烹濱海鮮味。",
    },
  ];

  const PIN_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';

  const esc =
    typeof window.escapeHtml === "function"
      ? window.escapeHtml
      : function (s) {
          return String(s == null ? "" : s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
        };

  const getQs =
    typeof window.qs === "function"
      ? window.qs
      : function (name) {
          return new URLSearchParams(location.search).get(name);
        };

  let allRestaurants = [];
  let categories = [];
  let listingById = {};
  let activeCity = "";
  let activeCat = "";

  const heroPillsEl = document.getElementById("hero-city-pills");
  const cityChipsEl = document.getElementById("food-city-chips");
  const catChipsEl = document.getElementById("food-cat-chips");
  const qInput = document.getElementById("f-food-q");
  const resetBtn = document.getElementById("f-food-reset");
  const countEl = document.getElementById("food-count");
  const sectionsEl = document.getElementById("restaurant-sections");

  function syncUrl() {
    const p = new URLSearchParams();
    if (activeCity) p.set("city", activeCity);
    if (activeCat) p.set("cat", activeCat);
    if (qInput && qInput.value.trim()) p.set("q", qInput.value.trim());
    const next = p.toString() ? "?" + p.toString() : location.pathname;
    try {
      history.replaceState(null, "", next);
    } catch (e) {}
  }

  function countByCity(list) {
    const counts = {};
    list.forEach(function (r) {
      counts[r.city_key] = (counts[r.city_key] || 0) + 1;
    });
    return counts;
  }

  function renderHeroPills() {
    if (!heroPillsEl) return;
    const counts = countByCity(allRestaurants);
    heroPillsEl.innerHTML = FOOD_CITIES.map(function (c) {
      const n = counts[c.key] || 0;
      return (
        '<button type="button" class="food-hero-pill" data-jump-city="' +
        esc(c.key) +
        '">' +
        esc(c.label) +
        " <span>(" +
        n +
        ")</span></button>"
      );
    }).join("");

    heroPillsEl.querySelectorAll("[data-jump-city]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeCity = btn.getAttribute("data-jump-city") || "";
        activeCat = "";
        renderCityChipsLocal();
        renderCatChips();
        renderDirectory();
        const dir = document.getElementById("restaurant-directory");
        if (dir) dir.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  function renderCityChipsLocal() {
    if (!cityChipsEl) return;
    const counts = countByCity(allRestaurants);
    const items = [{ key: "", label: "全部城市", count: allRestaurants.length }].concat(
      FOOD_CITIES.map(function (c) {
        return { key: c.key, label: c.label, count: counts[c.key] || 0 };
      })
    );

    cityChipsEl.innerHTML = items
      .map(function (c) {
        const isOn = c.key === activeCity;
        return (
          '<button type="button" class="chip' +
          (isOn ? " on" : "") +
          '" data-city="' +
          esc(c.key) +
          '" aria-pressed="' +
          (isOn ? "true" : "false") +
          '">' +
          esc(c.label) +
          ' <span class="chip-n">(' +
          c.count +
          ")</span></button>"
        );
      })
      .join("");

    cityChipsEl.querySelectorAll(".chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeCity = btn.getAttribute("data-city") || "";
        renderCityChipsLocal();
        renderDirectory();
      });
    });
  }

  function renderCatChips() {
    if (!catChipsEl || !categories.length) return;
    catChipsEl.innerHTML = categories
      .map(function (cat) {
        const isOn = cat.key === activeCat;
        return (
          '<button type="button" class="cat-chip' +
          (isOn ? " on" : "") +
          '" data-cat="' +
          esc(cat.key) +
          '" aria-pressed="' +
          (isOn ? "true" : "false") +
          '">' +
          esc(cat.label) +
          "</button>"
        );
      })
      .join("");

    catChipsEl.querySelectorAll(".cat-chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeCat = btn.getAttribute("data-cat") || "";
        renderCatChips();
        renderDirectory();
      });
    });
  }

  function restaurantCardHTML(r) {
    const photo = r.photo || {};
    const imgSrc = photo.url || (window.FALLBACK_IMG || "assets/cover-fallback.jpg");
    const imgAlt = photo.alt || r.name_zh;
    const sigHtml = (r.signatures || [])
      .map(function (s) {
        return '<span class="rest-sig-tag">' + esc(s) + "</span>";
      })
      .join("");

    const stays = (r.stay_ids || [])
      .map(function (id) {
        return listingById[id] || null;
      })
      .filter(Boolean);

    const staysHtml = stays.length
      ? '<div class="rest-stays">' +
        '<span class="rest-stays-label">附近住宿</span>' +
        stays
          .map(function (st) {
            return (
              '<a class="rest-stay-pill" href="listing.html?id=' +
              encodeURIComponent(st.id) +
              '">' +
              esc(st.name_zh) +
              "</a>"
            );
          })
          .join("") +
        "</div>"
      : "";

    const sourceHtml =
      r.source_url && r.source_name
        ? '<span>資料：<a href="' +
          esc(r.source_url) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(r.source_name) +
          "</a></span>"
        : r.source_name
        ? "<span>資料：" + esc(r.source_name) + "</span>"
        : "";

    const photoCreditHtml =
      photo.commons_url && photo.license
        ? '<span>圖片：<a href="' +
          esc(photo.commons_url) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(photo.credit_author || "Wikimedia Commons") +
          " (" +
          esc(photo.license) +
          ")</a></span>"
        : "";

    return (
      '<article class="rest-card" id="rest-' +
      esc(r.id) +
      '">' +
      '<div class="rest-media">' +
      '<img src="' +
      esc(imgSrc) +
      '" alt="' +
      esc(imgAlt) +
      '" loading="lazy" decoding="async" />' +
      (r.badge ? '<span class="rest-badge">' + esc(r.badge) + "</span>" : "") +
      '<span class="rest-district-pill">' +
      PIN_SVG +
      "<span>" +
      esc(r.city_label + " · " + r.district) +
      "</span></span>" +
      "</div>" +
      '<div class="rest-body">' +
      '<p class="rest-cuisine">' +
      esc(r.cuisine || "") +
      "</p>" +
      '<div class="rest-head">' +
      "<h3>" +
      esc(r.name_zh) +
      "</h3>" +
      (r.name_en ? '<p class="rest-en">' + esc(r.name_en) + "</p>" : "") +
      "</div>" +
      '<p class="rest-summary">' +
      esc(r.summary || "") +
      "</p>" +
      (sigHtml
        ? '<div class="rest-sigs"><span class="rest-sigs-label">招牌必點</span>' +
          sigHtml +
          "</div>"
        : "") +
      (r.address_area
        ? '<p class="rest-loc">' + PIN_SVG + "<span>" + esc(r.address_area) + "</span></p>"
        : "") +
      staysHtml +
      '<div class="rest-provenance">' +
      sourceHtml +
      photoCreditHtml +
      "</div>" +
      "</div>" +
      "</article>"
    );
  }

  function renderDirectory() {
    if (!sectionsEl || !countEl) return;
    const q = (qInput ? qInput.value : "").trim().toLowerCase();
    if (resetBtn) resetBtn.hidden = !(activeCity || activeCat || q);
    syncUrl();

    const filtered = allRestaurants.filter(function (r) {
      if (activeCity && r.city_key !== activeCity) return false;
      if (activeCat && r.category !== activeCat) return false;
      if (q) {
        const stayNames = (r.stay_ids || [])
          .map(function (id) {
            return listingById[id] ? listingById[id].name_zh : "";
          })
          .join(" ");
        const hay = [
          r.name_zh,
          r.name_en,
          r.city_label,
          r.district,
          r.cuisine,
          r.badge,
          r.summary,
          (r.signatures || []).join(" "),
          r.address_area,
          stayNames,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      countEl.innerHTML = "顯示 <strong>0</strong> 間精選餐廳";
      sectionsEl.innerHTML =
        '<p class="empty">找不到符合條件的餐廳，請切換城市、菜系或清除搜尋關鍵字。</p>';
      return;
    }

    const groups = [];
    FOOD_CITIES.forEach(function (city) {
      const items = filtered.filter(function (r) {
        return r.city_key === city.key;
      });
      if (items.length) {
        groups.push({ city: city, items: items });
      }
    });

    countEl.innerHTML =
      "顯示 <strong>" +
      filtered.length +
      "</strong> 間真實精選餐廳，涵蓋 <strong>" +
      groups.length +
      "</strong> 個大灣區城市";

    sectionsEl.innerHTML = groups
      .map(function (g) {
        return (
          '<section class="rest-city-section" id="city-' +
          esc(g.city.key) +
          '" aria-label="' +
          esc(g.city.label) +
          '精選餐廳">' +
          '<div class="rest-city-head">' +
          '<div class="rest-city-head-left">' +
          '<p class="rest-city-eyebrow">' +
          esc(g.city.en) +
          "</p>" +
          '<div class="rest-city-title-row">' +
          "<h2>" +
          esc(g.city.label) +
          "精選餐廳</h2>" +
          '<span class="rest-city-count">共 ' +
          g.items.length +
          " 間</span>" +
          "</div>" +
          '<p class="rest-city-tagline">' +
          esc(g.city.tagline) +
          "</p>" +
          "</div>" +
          '<a class="rest-city-stay-link" href="listings.html?city=' +
          encodeURIComponent(g.city.key) +
          '">查看' +
          esc(g.city.label) +
          "全部住宿 →</a>" +
          "</div>" +
          '<div class="rest-grid">' +
          g.items.map(restaurantCardHTML).join("") +
          "</div>" +
          "</section>"
        );
      })
      .join("");
  }

  function bindEvents() {
    let searchTimer = null;
    if (qInput) {
      qInput.addEventListener("input", function () {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(renderDirectory, 150);
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        activeCity = "";
        activeCat = "";
        if (qInput) qInput.value = "";
        renderCityChipsLocal();
        renderCatChips();
        renderDirectory();
      });
    }
  }

  function init() {
    if (typeof window.initMotionReveal === "function") {
      window.initMotionReveal();
    }

    if (typeof window.renderFeatureCards === "function") {
      window.renderFeatureCards(document.getElementById("food-features-grid"), {
        prefix: "",
        slugs: [
          "2026-10-19-cotai-food-walk.html",
          "2026-10-21-taipa-village-halfday.html",
          "2026-10-20-coloane-slow-halfday.html",
          "2026-10-19-peninsula-slow-morning.html",
        ],
      });
    }

    activeCity = getQs("city") || "";
    activeCat = getQs("cat") || "";
    if (qInput) qInput.value = getQs("q") || "";
    bindEvents();

    const restaurantsPromise = fetch("data/restaurants.json?v=" + FOOD_CACHE_V).then(function (res) {
      if (!res.ok) throw new Error("無法載入餐廳資料（data/restaurants.json）");
      return res.json();
    });

    const listingsPromise =
      typeof window.loadListings === "function"
        ? window.loadListings().catch(function () {
            return { listings: [] };
          })
        : Promise.resolve({ listings: [] });

    Promise.all([restaurantsPromise, listingsPromise])
      .then(function (results) {
        const restData = results[0] || {};
        const listingsData = results[1] || { listings: [] };

        allRestaurants = Array.isArray(restData.restaurants) ? restData.restaurants : [];
        categories = Array.isArray(restData.categories) ? restData.categories : [];

        listingById = {};
        (listingsData.listings || []).forEach(function (l) {
          if (l && l.id) listingById[l.id] = l;
        });

        renderHeroPills();
        renderCityChipsLocal();
        renderCatChips();
        renderDirectory();
      })
      .catch(function (err) {
        if (countEl) countEl.textContent = "載入失敗";
        if (sectionsEl) {
          sectionsEl.innerHTML =
            '<p class="error">' + esc(err && err.message ? err.message : "載入餐廳資料失敗") + "</p>";
        }
      });
  }

  init();
})();
