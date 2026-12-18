(function () {
  "use strict";

  const API = "https://api.frankfurter.dev/v1";
  const STORAGE_KEY = "kurs-history-v1";
  const CACHE_KEY = "kurs-cache-v1";
  const MAX_HISTORY = 12;

  const CURRENCIES = {
    PLN: "Polski złoty",
    EUR: "Euro",
    USD: "Dolar amerykański",
    GBP: "Funt brytyjski",
    CHF: "Frank szwajcarski",
    CZK: "Korona czeska",
    SEK: "Korona szwedzka",
    NOK: "Korona norweska",
    DKK: "Korona duńska",
    HUF: "Forint węgierski",
    RON: "Lej rumuński",
    BGN: "Lew bułgarski",
    TRY: "Lira turecka",
    JPY: "Jen japoński",
    CAD: "Dolar kanadyjski",
    AUD: "Dolar australijski",
    CNY: "Juan chiński",
    INR: "Rupia indyjska",
    BRL: "Real brazylijski",
    MXN: "Peso meksykańskie",
    KRW: "Won południowokoreański",
    SGD: "Dolar singapurski",
    HKD: "Dolar hongkoński",
    NZD: "Dolar nowozelandzki",
    ILS: "Szekel izraelski",
    ZAR: "Rand południowoafrykański",
  };

  const amountEl = document.getElementById("amount");
  const fromEl = document.getElementById("from");
  const toEl = document.getElementById("to");
  const swapBtn = document.getElementById("swap");
  const loadingEl = document.getElementById("loading");
  const errorEl = document.getElementById("error");
  const outputEl = document.getElementById("output");
  const convertedEl = document.getElementById("converted-value");
  const rateInfoEl = document.getElementById("rate-info");
  const rateDateEl = document.getElementById("rate-date");
  const historyEl = document.getElementById("history");
  const historyEmptyEl = document.getElementById("history-empty");
  const clearBtn = document.getElementById("clear-history");

  let debounceTimer = null;
  let lastFetch = null;

  function populateSelects() {
    const codes = Object.keys(CURRENCIES);
    codes.forEach((code) => {
      const opt1 = document.createElement("option");
      opt1.value = code;
      opt1.textContent = `${code} — ${CURRENCIES[code]}`;
      fromEl.appendChild(opt1);

      const opt2 = document.createElement("option");
      opt2.value = code;
      opt2.textContent = `${code} — ${CURRENCIES[code]}`;
      toEl.appendChild(opt2);
    });
    fromEl.value = "PLN";
    toEl.value = "EUR";
  }

  function formatNumber(n, maxFrac = 4) {
    if (!Number.isFinite(n)) return "—";
    return n.toLocaleString("pl-PL", {
      maximumFractionDigits: maxFrac,
      minimumFractionDigits: 0,
    });
  }

  function formatCurrency(n, code) {
    try {
      return n.toLocaleString("pl-PL", {
        style: "currency",
        currency: code,
        maximumFractionDigits: code === "JPY" || code === "KRW" ? 0 : 2,
      });
    } catch {
      return `${formatNumber(n, 2)} ${code}`;
    }
  }

  function showLoading(show) {
    loadingEl.hidden = !show;
    if (show) {
      errorEl.hidden = true;
      outputEl.hidden = true;
    }
  }

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = false;
    loadingEl.hidden = true;
    outputEl.hidden = true;
  }

  function showResult(value, rate, date, from, to, amount) {
    convertedEl.textContent = formatCurrency(value, to);
    rateInfoEl.textContent = `1 ${from} = ${formatNumber(rate, 6)} ${to}`;
    rateDateEl.textContent = date ? `Kurs z dnia ${date}` : "";
    outputEl.hidden = false;
    loadingEl.hidden = true;
    errorEl.hidden = true;
  }

  function getCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {}
  }

  async function fetchRate(from, to) {
    if (from === to) {
      return { rate: 1, date: null, offline: false };
    }

    const cache = getCache();
    const key = `${from}_${to}`;
    if (cache && cache[key] && Date.now() - cache.ts < 6 * 60 * 60 * 1000) {
      return { rate: cache[key].rate, date: cache[key].date, offline: false };
    }

    const url = `${API}/latest?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const rate = data.rates[to];
    if (typeof rate !== "number") throw new Error("Brak kursu");

    const entry = { rate, date: data.date };
    const nextCache = cache && typeof cache === "object" ? { ...cache } : {};
    nextCache[key] = entry;
    nextCache.ts = Date.now();
    setCache(nextCache);

    return { rate, date: data.date, offline: false };
  }

  function useOfflineRate(from, to) {
    const cache = getCache();
    if (!cache) return null;
    const key = `${from}_${to}`;
    if (cache[key]) return { rate: cache[key].rate, date: cache[key].date, offline: true };
    const inv = `${to}_${from}`;
    if (cache[inv] && cache[inv].rate) {
      return { rate: 1 / cache[inv].rate, date: cache[inv].date, offline: true };
    }
    return null;
  }

  async function convert() {
    const amount = parseFloat(amountEl.value);
    const from = fromEl.value;
    const to = toEl.value;

    if (!Number.isFinite(amount) || amount < 0) {
      showError("Podaj poprawną kwotę.");
      return;
    }

    showLoading(true);
    try {
      let result;
      try {
        result = await fetchRate(from, to);
      } catch (netErr) {
        const offline = useOfflineRate(from, to);
        if (offline) {
          result = offline;
        } else {
          throw netErr;
        }
      }

      const value = amount * result.rate;
      showResult(value, result.rate, result.date, from, to, amount);
      if (result.offline) {
        rateDateEl.textContent += " (zapisany offline)";
      }
      lastFetch = { amount, from, to, value, rate: result.rate, date: result.date };
      addHistory(lastFetch);
    } catch (e) {
      showError("Nie udało się pobrać kursu. Sprawdź połączenie lub spróbuj później.");
      console.error(e);
    }
  }

  function scheduleConvert() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(convert, 280);
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveHistory(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
    } catch {}
  }

  function addHistory(item) {
    let list = loadHistory();
    list = list.filter(
      (h) => !(h.from === item.from && h.to === item.to && Math.abs(h.amount - item.amount) < 1e-9)
    );
    list.unshift({
      amount: item.amount,
      from: item.from,
      to: item.to,
      value: item.value,
      rate: item.rate,
      ts: Date.now(),
    });
    saveHistory(list);
    renderHistory();
  }

  function renderHistory() {
    const list = loadHistory();
    historyEl.innerHTML = "";
    if (list.length === 0) {
      historyEmptyEl.hidden = false;
      clearBtn.hidden = true;
      return;
    }
    historyEmptyEl.hidden = true;
    clearBtn.hidden = false;
    list.forEach((h) => {
      const li = document.createElement("li");
      const left = document.createElement("span");
      left.textContent = `${formatNumber(h.amount, 2)} ${h.from} → ${formatCurrency(h.value, h.to)}`;
      const right = document.createElement("span");
      right.className = "pair";
      right.textContent = `${h.from}/${h.to}`;
      li.appendChild(left);
      li.appendChild(right);
      li.tabIndex = 0;
      li.setAttribute("role", "button");
      li.addEventListener("click", () => {
        amountEl.value = h.amount;
        fromEl.value = h.from;
        toEl.value = h.to;
        convert();
      });
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          li.click();
        }
      });
      historyEl.appendChild(li);
    });
  }

  swapBtn.addEventListener("click", () => {
    const a = fromEl.value;
    fromEl.value = toEl.value;
    toEl.value = a;
    convert();
  });

  amountEl.addEventListener("input", scheduleConvert);
  fromEl.addEventListener("change", convert);
  toEl.addEventListener("change", convert);

  clearBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    renderHistory();
  });

  populateSelects();
  renderHistory();
  convert();
})();
