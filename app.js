(() => {
  "use strict";

  const data = window.GENERAL_DATA;
  if (!data || !Array.isArray(data.cards)) {
    document.querySelector("#result-summary").textContent = "武将数据加载失败";
    return;
  }

  const cards = data.cards;
  const cardById = new Map(cards.map((card) => [card.id, card]));
  const collator = new Intl.Collator("zh-CN", {
    numeric: true,
    sensitivity: "base",
  });

  const elements = {
    grid: document.querySelector("#card-grid"),
    search: document.querySelector("#search-input"),
    clearSearch: document.querySelector("#search-clear"),
    filters: document.querySelector("#filter-track"),
    summary: document.querySelector("#result-summary"),
    empty: document.querySelector("#empty-state"),
    reset: document.querySelector("#reset-filters"),
    sort: document.querySelector("#sort-select"),
    heroCount: document.querySelector("#hero-count"),
    heroTagCount: document.querySelector("#hero-tag-count"),
    dialog: document.querySelector("#card-dialog"),
    dialogClose: document.querySelector("#dialog-close"),
    dialogImage: document.querySelector("#dialog-image"),
    dialogImageLink: document.querySelector("#dialog-image-link"),
    dialogIndex: document.querySelector("#dialog-index"),
    dialogName: document.querySelector("#dialog-name"),
    dialogTitle: document.querySelector("#dialog-title"),
    dialogNote: document.querySelector("#dialog-note"),
    dialogTags: document.querySelector("#dialog-tags"),
    dialogSize: document.querySelector("#dialog-size"),
    dialogDate: document.querySelector("#dialog-date"),
    dialogSource: document.querySelector("#dialog-source"),
    dialogAttachments: document.querySelector("#dialog-attachments"),
    attachmentList: document.querySelector("#attachment-list"),
    dialogDownload: document.querySelector("#dialog-download"),
    copyLink: document.querySelector("#copy-link"),
    copyStatus: document.querySelector("#copy-status"),
    previous: document.querySelector("#previous-card"),
    next: document.querySelector("#next-card"),
  };

  const tagCounts = new Map();
  for (const card of cards) {
    for (const tag of card.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }

  const priorityTags = [
    "谋",
    "界",
    "神",
    "星",
    "威",
    "乐",
    "手杀",
    "OL",
    "十周年",
    "新版UI",
    "海外",
    "标准",
    "SP",
    "魔",
    "宝宝杀",
    "线下",
  ];
  const remainingTags = [...tagCounts.keys()]
    .filter((tag) => !priorityTags.includes(tag))
    .sort((a, b) => tagCounts.get(b) - tagCounts.get(a) || collator.compare(a, b));
  const allFilterTags = priorityTags.filter((tag) => tagCounts.has(tag));
  allFilterTags.push(...remainingTags);

  const params = new URLSearchParams(window.location.search);
  const requestedTag = params.get("tag") || "全部";
  const requestedSort = params.get("sort") || "source";
  const state = {
    query: params.get("q") || "",
    tag: requestedTag === "全部" || tagCounts.has(requestedTag) ? requestedTag : "全部",
    sort: ["source", "name", "date"].includes(requestedSort) ? requestedSort : "source",
    visibleCards: [],
    activeCard: null,
    activeIndex: -1,
    copyTimer: 0,
  };

  elements.search.value = state.query;
  elements.clearSearch.hidden = !state.query;
  elements.sort.value = state.sort;
  elements.heroCount.textContent = String(data.count).padStart(2, "0");
  elements.heroTagCount.textContent = String(tagCounts.size).padStart(2, "0");

  function normalize(value) {
    return String(value)
      .normalize("NFKC")
      .toLocaleLowerCase("zh-CN")
      .replace(/\s+/g, "");
  }

  function matchesQuery(card, query) {
    if (!query) {
      return true;
    }
    const haystack = normalize(
      [card.name, card.title, card.note, card.code, card.source, ...card.tags].join("|"),
    );
    return query
      .split(/\s+/)
      .filter(Boolean)
      .every((token) => haystack.includes(normalize(token)));
  }

  function sortedCards(list) {
    return [...list].sort((a, b) => {
      if (state.sort === "date") {
        return b.date.localeCompare(a.date) || collator.compare(a.source, b.source);
      }
      if (state.sort === "name") {
        return collator.compare(a.name, b.name) || collator.compare(a.source, b.source);
      }
      return collator.compare(a.source, b.source);
    });
  }

  function updateUrl(preserveHash = true) {
    const nextParams = new URLSearchParams();
    if (state.query.trim()) {
      nextParams.set("q", state.query.trim());
    }
    if (state.tag !== "全部") {
      nextParams.set("tag", state.tag);
    }
    if (state.sort !== "source") {
      nextParams.set("sort", state.sort);
    }
    const query = nextParams.toString();
    const hash = preserveHash ? window.location.hash : "";
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${hash}`,
    );
  }

  function renderFilters() {
    const fragment = document.createDocumentFragment();
    for (const tag of ["全部", ...allFilterTags]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "filter-chip";
      button.dataset.tag = tag;
      button.setAttribute("aria-pressed", String(state.tag === tag));
      button.append(document.createTextNode(tag));
      if (tag !== "全部") {
        const count = document.createElement("small");
        count.textContent = String(tagCounts.get(tag));
        button.append(count);
      }
      fragment.append(button);
    }
    elements.filters.replaceChildren(fragment);
  }

  function captionFor(card) {
    if (card.title) {
      return card.title;
    }
    if (card.note) {
      return card.note;
    }
    if (card.tags.length) {
      return card.tags.slice(0, 2).join(" · ");
    }
    return card.source;
  }

  function createCard(card, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "general-card";
    button.dataset.cardId = card.id;
    button.setAttribute(
      "aria-label",
      `查看${card.name}${card.title ? `，${card.title}` : ""}的卡面`,
    );

    const visual = document.createElement("div");
    visual.className = "card-visual";

    const image = document.createElement("img");
    image.src = card.thumb;
    image.alt = "";
    image.width = 480;
    image.height = 673;
    image.loading = index < 12 ? "eager" : "lazy";
    image.decoding = "async";
    image.fetchPriority = index < 8 ? "high" : "auto";

    const number = document.createElement("span");
    number.className = "card-number";
    number.setAttribute("aria-hidden", "true");
    number.textContent = String(index + 1).padStart(3, "0");

    const caption = document.createElement("span");
    caption.className = "card-caption";
    const name = document.createElement("strong");
    name.textContent = card.name;
    const meta = document.createElement("span");
    meta.textContent = captionFor(card);
    caption.append(name, meta);

    visual.append(image, number, caption);
    button.append(visual);
    return button;
  }

  function renderCards() {
    const query = state.query.trim();
    const visible = sortedCards(
      cards.filter(
        (card) =>
          (state.tag === "全部" || card.tags.includes(state.tag)) &&
          matchesQuery(card, query),
      ),
    );

    state.visibleCards = visible;
    const fragment = document.createDocumentFragment();
    visible.forEach((card, index) => fragment.append(createCard(card, index)));
    elements.grid.replaceChildren(fragment);
    elements.grid.hidden = visible.length === 0;
    elements.empty.hidden = visible.length !== 0;
    elements.summary.textContent =
      visible.length === cards.length
        ? `共 ${cards.length} 位武将 · 当前全部显示`
        : `共 ${cards.length} 位 · 当前显示 ${visible.length} 位`;
    elements.clearSearch.hidden = !query;
    updateUrl();
  }

  function setTag(tag) {
    state.tag = tag;
    renderFilters();
    renderCards();
  }

  function openCard(card, navigationList = state.visibleCards) {
    if (!card) {
      return;
    }
    const list = navigationList.length ? navigationList : sortedCards(cards);
    const index = list.findIndex((item) => item.id === card.id);
    state.activeCard = card;
    state.activeIndex = index >= 0 ? index : 0;
    state.visibleCards = list;

    elements.dialogIndex.textContent = `第 ${String(state.activeIndex + 1).padStart(3, "0")} 席 · 共 ${list.length} 席`;
    elements.dialogName.textContent = card.name;
    elements.dialogTitle.textContent = card.title || "";
    elements.dialogTitle.hidden = !card.title;
    elements.dialogNote.textContent = card.note ? `版本备注：${card.note}` : "";
    elements.dialogNote.hidden = !card.note;

    elements.dialogTags.replaceChildren();
    if (card.tags.length) {
      for (const tag of card.tags) {
        const item = document.createElement("span");
        item.textContent = tag;
        elements.dialogTags.append(item);
      }
    } else {
      const item = document.createElement("span");
      item.className = "none";
      item.textContent = "无版本标签";
      elements.dialogTags.append(item);
    }

    elements.dialogImage.src = card.image;
    elements.dialogImage.alt = `${card.name}${card.title ? `，${card.title}` : ""}卡面`;
    elements.dialogImageLink.href = card.image;
    elements.dialogSize.textContent = card.pixels;
    elements.dialogDate.textContent = card.date;
    elements.dialogSource.textContent = card.filename || card.source;
    elements.dialogDownload.href = card.image;
    elements.dialogDownload.download = `${card.name}-${card.id}.webp`;

    elements.dialogAttachments.hidden = !card.attachments?.length;
    elements.attachmentList.replaceChildren();
    for (const attachment of card.attachments || []) {
      const link = document.createElement("a");
      link.href = attachment.image;
      link.target = "_blank";
      link.rel = "noopener";
      link.title = attachment.source;
      const image = document.createElement("img");
      image.src = attachment.image;
      image.alt = attachment.name;
      image.loading = "lazy";
      link.append(image);
      elements.attachmentList.append(link);
    }

    elements.copyStatus.textContent = "";
    if (!elements.dialog.open) {
      elements.dialog.showModal();
      document.body.style.overflow = "hidden";
    }
    elements.dialog.scrollTop = 0;
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#card=${card.id}`);
  }

  function stepCard(direction) {
    if (!state.visibleCards.length) {
      return;
    }
    const nextIndex =
      (state.activeIndex + direction + state.visibleCards.length) %
      state.visibleCards.length;
    openCard(state.visibleCards[nextIndex], state.visibleCards);
  }

  function closeDialog() {
    if (elements.dialog.open) {
      elements.dialog.close();
    }
  }

  function setCopyStatus(message) {
    window.clearTimeout(state.copyTimer);
    elements.copyStatus.textContent = message;
    state.copyTimer = window.setTimeout(() => {
      elements.copyStatus.textContent = "";
    }, 2200);
  }

  async function copyCurrentLink() {
    if (!state.activeCard) {
      return;
    }
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#card=${state.activeCard.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("链接已复制");
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      setCopyStatus(copied ? "链接已复制" : "复制失败，请手动复制地址");
    }
  }

  let searchTimer = 0;
  elements.search.addEventListener("input", () => {
    state.query = elements.search.value;
    elements.clearSearch.hidden = !state.query;
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(renderCards, 80);
  });

  elements.clearSearch.addEventListener("click", () => {
    state.query = "";
    elements.search.value = "";
    elements.search.focus();
    renderCards();
  });

  elements.filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tag]");
    if (button) {
      setTag(button.dataset.tag);
    }
  });

  elements.sort.addEventListener("change", () => {
    state.sort = elements.sort.value;
    renderCards();
  });

  elements.grid.addEventListener("click", (event) => {
    const tile = event.target.closest("[data-card-id]");
    if (!tile) {
      return;
    }
    const card = cardById.get(tile.dataset.cardId);
    openCard(card, state.visibleCards);
  });

  elements.reset.addEventListener("click", () => {
    state.query = "";
    state.tag = "全部";
    state.sort = "source";
    elements.search.value = "";
    elements.sort.value = "source";
    renderFilters();
    renderCards();
  });

  elements.dialogClose.addEventListener("click", closeDialog);
  elements.previous.addEventListener("click", () => stepCard(-1));
  elements.next.addEventListener("click", () => stepCard(1));
  elements.copyLink.addEventListener("click", copyCurrentLink);

  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) {
      closeDialog();
    }
  });

  elements.dialog.addEventListener("close", () => {
    document.body.style.overflow = "";
    state.activeCard = null;
    state.activeIndex = -1;
    updateUrl(false);
  });

  document.addEventListener("keydown", (event) => {
    if (!elements.dialog.open || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepCard(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepCard(1);
    }
  });

  renderFilters();
  renderCards();

  const deepLink = window.location.hash.match(/^#card=(g\d{3})$/);
  if (deepLink && cardById.has(deepLink[1])) {
    const card = cardById.get(deepLink[1]);
    openCard(card, state.visibleCards);
  }
})();
