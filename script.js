const AUTH_STORAGE_KEY = "editorial_auth";
const VALID_LOGIN_ID = "admin";
const VALID_LOGIN_PASS = "admin";
const ALLOWED_REDIRECT_PAGES = ["dashboard.html", "board.html", "editor.html", "index.html"];

const defaultArticles = [
  {
    id: 1,
    title: "HTML5 & CSS3 Project Guide",
    category: "Web Dev",
    author: "Devansh",
    stage: "In Review",
    abstract: "Comprehensive web design workflow documentation",
    content: "A responsive editorial workflow interface built using semantic HTML5, modern CSS3, and Bootstrap 5.3 components. Designed with a sleek dark Sanity-inspired theme for college presentation."
  },
  {
    id: 2,
    title: "Database Management Systems",
    category: "Database",
    author: "Ayush",
    stage: "Published",
    abstract: "Relational database schemas and query indexing",
    content: "Relational schemas and SQL query indexing for academic coursework."
  },
  {
    id: 3,
    title: "Computer Networks Notes",
    category: "Networking",
    author: "Devansh",
    stage: "Draft",
    abstract: "OSI 7 layer architecture & TCP/IP protocols",
    content: "Detailed study notes on networking layers and TCP/IP protocol stack."
  }
];

let currentTopicFilter = "All";
let currentModalTheme = "light";

function getArticles() {
  const stored = localStorage.getItem("editorial_articles");
  if (stored !== null && stored !== "") {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch (err) {
      // Fall back to default articles if storage is malformed
    }
  }
  saveArticles(defaultArticles);
  return defaultArticles.slice();
}

function saveArticles(list) {
  localStorage.setItem("editorial_articles", JSON.stringify(list));
}

function getQueryParameter(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}

function escapeHtml(text) {
  if (text === null || text === undefined) {
    return "";
  }
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getStageMeta(stage) {
  if (stage === "In Review") {
    return { badgeClass: "bg-warning text-dark", iconClass: "bi-clock", label: "In Review" };
  }
  if (stage === "Published") {
    return { badgeClass: "bg-success", iconClass: "bi-check-circle", label: "Published" };
  }
  return { badgeClass: "bg-secondary", iconClass: "bi-pencil", label: stage || "Draft" };
}

function getAuthorMeta(author) {
  const cleanName = author && author.trim() ? author.trim() : "Anonymous";
  const initial = cleanName.charAt(0).toUpperCase();
  const colorClass = initial === "A" ? "bg-success" : "bg-danger";
  return { name: cleanName, initial: initial, colorClass: colorClass };
}

function getReadingStats(content) {
  const raw = content || "";
  const trimmed = raw.trim();
  const words = trimmed === "" ? 0 : trimmed.split(/\s+/).length;
  const minutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));
  return {
    words: words,
    chars: raw.length,
    minutesLabel: words === 0 ? "< 1 min read" : minutes + " min read"
  };
}

function formatInlineMarkdown(rawText) {
  const parts = String(rawText).split(/(`[^`]+`)/g);
  return parts
    .map(function (segment) {
      if (segment.length >= 2 && segment.startsWith("`") && segment.endsWith("`")) {
        return "<code>" + escapeHtml(segment.slice(1, -1)) + "</code>";
      }
      let safe = escapeHtml(segment);
      safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      safe = safe.replace(/\*([^*]+)\*/g, "<em>$1</em>");
      return safe;
    })
    .join("");
}

function formatArticleMarkdown(rawText) {
  const text = (rawText || "").replace(/\r\n/g, "\n").trim();
  if (text === "") {
    return "<p class='opacity-50 fst-italic mb-0'>Start typing in the editor to see your live formatted article preview here...</p>";
  }

  const lines = text.split("\n");
  const blocks = [];
  let listItems = [];
  let paragraphLines = [];

  function flushList() {
    if (listItems.length > 0) {
      blocks.push("<ul>" + listItems.join("") + "</ul>");
      listItems = [];
    }
  }

  function flushParagraph() {
    if (paragraphLines.length > 0) {
      blocks.push("<p>" + paragraphLines.join("<br>") + "</p>");
      paragraphLines = [];
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === "") {
      flushList();
      flushParagraph();
      continue;
    }

    if (trimmed.startsWith("### ")) {
      flushList();
      flushParagraph();
      blocks.push("<h4>" + formatInlineMarkdown(trimmed.slice(4)) + "</h4>");
    } else if (trimmed.startsWith("## ")) {
      flushList();
      flushParagraph();
      blocks.push("<h3>" + formatInlineMarkdown(trimmed.slice(3)) + "</h3>");
    } else if (trimmed.startsWith("# ")) {
      flushList();
      flushParagraph();
      blocks.push("<h2>" + formatInlineMarkdown(trimmed.slice(2)) + "</h2>");
    } else if (trimmed.startsWith("> ")) {
      flushList();
      flushParagraph();
      blocks.push("<blockquote>" + formatInlineMarkdown(trimmed.slice(2)) + "</blockquote>");
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      flushParagraph();
      listItems.push("<li>" + formatInlineMarkdown(trimmed.slice(2)) + "</li>");
    } else {
      flushList();
      paragraphLines.push(formatInlineMarkdown(line));
    }
  }

  flushList();
  flushParagraph();
  return blocks.join("");
}

function toggleSidebar(shouldOpen) {
  const sidebar = document.getElementById("studio-sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  const openBtn = document.getElementById("sidebar-open-btn");
  if (!sidebar) {
    return;
  }

  const nextState = typeof shouldOpen === "boolean" ? shouldOpen : !sidebar.classList.contains("open");
  sidebar.classList.toggle("open", nextState);
  if (backdrop) {
    backdrop.classList.toggle("show", nextState);
  }
  if (openBtn) {
    openBtn.setAttribute("aria-expanded", nextState ? "true" : "false");
  }
}

function setupNavigation() {
  const landingToggler = document.getElementById("landing-nav-toggler");
  const landingNavbar = document.getElementById("landingNavbar");
  if (landingToggler && landingNavbar) {
    landingToggler.addEventListener("click", function () {
      const isShown = landingNavbar.classList.toggle("show");
      landingToggler.setAttribute("aria-expanded", isShown ? "true" : "false");
    });

    const landingLinks = landingNavbar.querySelectorAll("a");
    for (let i = 0; i < landingLinks.length; i++) {
      landingLinks[i].addEventListener("click", function () {
        if (window.innerWidth < 992) {
          landingNavbar.classList.remove("show");
          landingToggler.setAttribute("aria-expanded", "false");
        }
      });
    }
  }

  const openBtn = document.getElementById("sidebar-open-btn");
  const closeBtn = document.getElementById("sidebar-close-btn");
  const backdrop = document.getElementById("sidebar-backdrop");

  if (openBtn) {
    openBtn.addEventListener("click", function () {
      toggleSidebar(true);
    });
  }
  if (closeBtn) {
    closeBtn.addEventListener("click", function () {
      toggleSidebar(false);
    });
  }
  if (backdrop) {
    backdrop.addEventListener("click", function () {
      toggleSidebar(false);
    });
  }

  const sidebarLinks = document.querySelectorAll("#studio-sidebar .nav-link");
  for (let i = 0; i < sidebarLinks.length; i++) {
    sidebarLinks[i].addEventListener("click", function () {
      if (window.innerWidth < 992) {
        toggleSidebar(false);
      }
    });
  }

  window.addEventListener("resize", function () {
    if (window.innerWidth >= 992) {
      toggleSidebar(false);
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      toggleSidebar(false);
      closeArticlePreviewModal();
    }
  });
}

function renderDashboard() {
  const articles = getArticles();
  const totalCount = articles.length;
  let draftCount = 0;
  let reviewCount = 0;
  let publishedCount = 0;

  for (let i = 0; i < articles.length; i++) {
    const item = articles[i];
    if (item.stage === "Draft") {
      draftCount++;
    } else if (item.stage === "In Review") {
      reviewCount++;
    } else if (item.stage === "Published") {
      publishedCount++;
    }
  }

  const totalEl = document.getElementById("total-articles-count");
  if (totalEl) {
    totalEl.textContent = totalCount;
  }

  const reviewEl = document.getElementById("review-articles-count");
  if (reviewEl) {
    reviewEl.textContent = reviewCount;
  }

  const publishedEl = document.getElementById("published-articles-count");
  if (publishedEl) {
    publishedEl.textContent = publishedCount;
  }

  const reviewBar = document.getElementById("review-articles-progress");
  if (reviewBar) {
    const reviewPercent = totalCount > 0 ? Math.round((reviewCount / totalCount) * 100) : 0;
    reviewBar.style.width = reviewPercent + "%";
  }

  const publishedBar = document.getElementById("published-articles-progress");
  if (publishedBar) {
    const publishedPercent = totalCount > 0 ? Math.round((publishedCount / totalCount) * 100) : 0;
    publishedBar.style.width = publishedPercent + "%";
  }

  const draftBadge = document.getElementById("stage-draft-count");
  if (draftBadge) {
    draftBadge.textContent = draftCount + (draftCount === 1 ? " Story" : " Stories");
  }

  const reviewBadge = document.getElementById("stage-review-count");
  if (reviewBadge) {
    reviewBadge.textContent = reviewCount + (reviewCount === 1 ? " Story" : " Stories");
  }

  const publishedBadge = document.getElementById("stage-published-count");
  if (publishedBadge) {
    publishedBadge.textContent = publishedCount + (publishedCount === 1 ? " Story" : " Stories");
  }

  const pipelineBadge = document.getElementById("pipeline-count-badge");
  if (pipelineBadge) {
    pipelineBadge.textContent = totalCount + (totalCount === 1 ? " story" : " stories");
  }

  const tbody = document.getElementById("articles-table-body");
  if (tbody) {
    let html = "";
    for (let i = 0; i < articles.length; i++) {
      const art = articles[i];
      const stageMeta = getStageMeta(art.stage);
      const authorMeta = getAuthorMeta(art.author);

      html += "<tr>";
      html += "<td data-label='Article'><div class='fw-bold text-white'>" + escapeHtml(art.title) + "</div><div class='text-secondary small'>" + escapeHtml(art.abstract) + "</div></td>";
      html += "<td data-label='Category'><span class='badge bg-secondary'>" + escapeHtml(art.category) + "</span></td>";
      html += "<td data-label='Author'><div class='d-inline-flex align-items-center gap-2'><span class='badge rounded-circle " + authorMeta.colorClass + " p-1' style='width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center;'>" + escapeHtml(authorMeta.initial) + "</span><span class='small'>" + escapeHtml(authorMeta.name) + "</span></div></td>";
      html += "<td data-label='Stage'><span class='badge " + stageMeta.badgeClass + "'><i class='bi " + stageMeta.iconClass + " me-1'></i>" + escapeHtml(stageMeta.label) + "</span></td>";
      html += "<td data-label='Action'><div class='d-inline-flex flex-wrap justify-content-end gap-1'>"
        + "<button type='button' class='btn btn-outline-info btn-sm rounded-pill px-2' onclick='openArticlePreviewModal(" + art.id + ")' title='Live Preview'><i class='bi bi-eye me-1'></i>Preview</button>"
        + "<a href='editor.html?id=" + art.id + "' class='btn btn-outline-secondary btn-sm rounded-pill px-3'><i class='bi bi-pencil me-1'></i>Edit</a>"
        + "<button type='button' class='btn btn-outline-danger btn-sm rounded-pill px-2' onclick='removeArticle(" + art.id + ")' title='Delete'><i class='bi bi-trash'></i></button>"
        + "</div></td>";
      html += "</tr>";
    }

    if (articles.length === 0) {
      html = "<tr><td colspan='5' class='text-center text-secondary py-4 empty-row'>No articles in pipeline. Click New Article to add one.</td></tr>";
    }

    tbody.innerHTML = html;
  }
}

function renderBoard(filter) {
  if (filter) {
    currentTopicFilter = filter;
  }

  const filterButtons = document.querySelectorAll(".topic-filter");
  for (let i = 0; i < filterButtons.length; i++) {
    const btn = filterButtons[i];
    const topic = btn.getAttribute("data-topic");
    if (topic === currentTopicFilter) {
      btn.className = "btn btn-dark btn-sm border-secondary text-white rounded-pill px-3 topic-filter active";
    } else {
      btn.className = "btn btn-outline-secondary btn-sm rounded-pill px-3 text-secondary topic-filter";
    }
  }

  const articles = getArticles();
  const draftList = [];
  const reviewList = [];
  const publishedList = [];

  for (let i = 0; i < articles.length; i++) {
    const art = articles[i];
    const matchesTopic = currentTopicFilter === "All" || art.category === currentTopicFilter;

    if (matchesTopic) {
      if (art.stage === "Draft") {
        draftList.push(art);
      } else if (art.stage === "In Review") {
        reviewList.push(art);
      } else if (art.stage === "Published") {
        publishedList.push(art);
      }
    }
  }

  const draftBadge = document.getElementById("board-draft-count");
  if (draftBadge) {
    draftBadge.textContent = draftList.length + (draftList.length === 1 ? " Story" : " Stories");
  }

  const reviewBadge = document.getElementById("board-review-count");
  if (reviewBadge) {
    reviewBadge.textContent = reviewList.length + (reviewList.length === 1 ? " Story" : " Stories");
  }

  const publishedBadge = document.getElementById("board-published-count");
  if (publishedBadge) {
    publishedBadge.textContent = publishedList.length + (publishedList.length === 1 ? " Story" : " Stories");
  }

  renderBoardColumn("board-draft-list", draftList, "No draft stories", function (item) {
    return "<span class='text-secondary small' style='font-size: 11px;'><i class='bi bi-clock me-1'></i>Draft</span>";
  }, function (item) {
    return "<button type='button' onclick='openArticlePreviewModal(" + item.id + ")' class='btn btn-outline-info btn-sm py-0 px-2 rounded-pill' style='font-size: 11px;' title='Live Preview'><i class='bi bi-eye'></i></button>"
      + "<a href='editor.html?id=" + item.id + "' class='btn btn-outline-secondary btn-sm py-0 px-2 rounded-pill' style='font-size: 11px;'>Edit</a>"
      + "<button type='button' onclick='changeStage(" + item.id + ", \"In Review\")' class='btn btn-warning btn-sm py-0 px-2 rounded-pill text-dark fw-bold' style='font-size: 11px;'>Review &rarr;</button>";
  });

  renderBoardColumn("board-review-list", reviewList, "No stories in review", function () {
    return "<span class='badge bg-warning text-dark' style='font-size: 10px;'>Awaiting Approval</span>";
  }, function (item) {
    return "<button type='button' onclick='openArticlePreviewModal(" + item.id + ")' class='btn btn-outline-info btn-sm py-0 px-2 rounded-pill' style='font-size: 11px;' title='Live Preview'><i class='bi bi-eye'></i></button>"
      + "<button type='button' onclick='changeStage(" + item.id + ", \"Draft\")' class='btn btn-outline-secondary btn-sm py-0 px-2 rounded-pill' style='font-size: 11px;'>&larr; Draft</button>"
      + "<a href='editor.html?id=" + item.id + "' class='btn btn-orange btn-sm py-0 px-2 rounded-pill fw-bold' style='font-size: 11px;'>Edit</a>"
      + "<button type='button' onclick='changeStage(" + item.id + ", \"Published\")' class='btn btn-success btn-sm py-0 px-2 rounded-pill fw-bold' style='font-size: 11px;'>Publish &rarr;</button>";
  });

  renderBoardColumn("board-published-list", publishedList, "No published stories", function () {
    return "<span class='badge bg-success' style='font-size: 10px;'>Live</span>";
  }, function (item) {
    return "<button type='button' onclick='openArticlePreviewModal(" + item.id + ")' class='btn btn-outline-info btn-sm py-0 px-2 rounded-pill' style='font-size: 11px;' title='Live Preview'><i class='bi bi-eye'></i></button>"
      + "<button type='button' onclick='changeStage(" + item.id + ", \"In Review\")' class='btn btn-outline-warning btn-sm py-0 px-2 rounded-pill' style='font-size: 11px;'>&larr; Review</button>"
      + "<a href='editor.html?id=" + item.id + "' class='btn btn-outline-secondary btn-sm py-0 px-2 rounded-pill' style='font-size: 11px;'>Edit</a>"
      + "<button type='button' onclick='removeArticle(" + item.id + ")' class='btn btn-outline-danger btn-sm py-0 px-2 rounded-pill' style='font-size: 11px;' title='Delete'><i class='bi bi-trash'></i></button>";
  });
}

function renderBoardColumn(containerId, items, emptyText, statusHtmlFn, actionsHtmlFn) {
  const container = document.getElementById(containerId);
  if (!container) {
    return;
  }
  let html = "";
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    html += "<div class='card card-inner p-3 rounded-3 shadow-sm mb-3'>";
    html += "<div class='d-flex justify-content-between align-items-start gap-2 mb-2'>";
    html += "<span class='badge bg-secondary' style='font-size: 10px;'>" + escapeHtml(item.category) + "</span>";
    html += statusHtmlFn(item);
    html += "</div>";
    html += "<div class='fw-bold text-white small mb-1'>" + escapeHtml(item.title) + "</div>";
    html += "<p class='text-secondary small mb-3' style='font-size: 11px;'>" + escapeHtml(item.abstract) + "</p>";
    html += "<div class='d-flex justify-content-between align-items-center flex-wrap gap-2 pt-2 border-top border-secondary'>";
    html += "<span class='text-secondary small' style='font-size: 11px;'><i class='bi bi-person me-1'></i>" + escapeHtml(item.author) + "</span>";
    html += "<div class='d-flex flex-wrap gap-1'>" + actionsHtmlFn(item) + "</div>";
    html += "</div></div>";
  }
  if (items.length === 0) {
    html = "<div class='text-secondary small text-center py-4'>" + escapeHtml(emptyText) + "</div>";
  }
  container.innerHTML = html;
}

function filterBoard(topic) {
  renderBoard(topic);
}

function changeStage(id, newStage) {
  const articles = getArticles();
  for (let i = 0; i < articles.length; i++) {
    if (articles[i].id === id) {
      articles[i].stage = newStage;
      break;
    }
  }
  saveArticles(articles);

  if (document.getElementById("board-draft-list")) {
    renderBoard(currentTopicFilter);
  }
  if (document.getElementById("articles-table-body")) {
    renderDashboard();
  }
  if (document.getElementById("preview-table-body")) {
    renderIndexPreview();
  }
}

function removeArticle(id) {
  const confirmDelete = window.confirm("Are you sure you want to delete this article?");
  if (!confirmDelete) {
    return;
  }

  const articles = getArticles();
  for (let i = 0; i < articles.length; i++) {
    if (articles[i].id === id) {
      articles.splice(i, 1);
      break;
    }
  }
  saveArticles(articles);

  if (document.getElementById("articles-table-body")) {
    renderDashboard();
  }
  if (document.getElementById("board-draft-list")) {
    renderBoard(currentTopicFilter);
  }
  if (document.getElementById("preview-table-body")) {
    renderIndexPreview();
  }
}

function ensurePreviewModal() {
  let overlay = document.getElementById("article-preview-overlay");
  if (overlay) {
    return overlay;
  }

  overlay = document.createElement("div");
  overlay.id = "article-preview-overlay";
  overlay.className = "article-preview-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "modal-preview-title");
  overlay.innerHTML = ""
    + "<div class='article-preview-dialog'>"
    + "  <div class='d-flex justify-content-between align-items-center flex-wrap gap-2 px-3 px-md-4 py-3 border-bottom border-secondary bg-black'>"
    + "    <div class='d-flex align-items-center gap-2'>"
    + "      <span class='live-dot'></span>"
    + "      <span class='fw-bold text-white small'>Article Live Preview</span>"
    + "    </div>"
    + "    <div class='d-flex align-items-center gap-2'>"
    + "      <div class='btn-group btn-group-sm' role='group' aria-label='Modal reader theme'>"
    + "        <button type='button' class='btn btn-light active' id='modal-theme-light' onclick='setModalPreviewTheme(\"light\")' title='Light Reader'><i class='bi bi-sun'></i></button>"
    + "        <button type='button' class='btn btn-outline-secondary text-white' id='modal-theme-dark' onclick='setModalPreviewTheme(\"dark\")' title='Dark Studio'><i class='bi bi-moon-stars'></i></button>"
    + "      </div>"
    + "      <button type='button' class='btn btn-outline-secondary btn-sm px-2' onclick='closeArticlePreviewModal()' aria-label='Close preview'><i class='bi bi-x-lg'></i></button>"
    + "    </div>"
    + "  </div>"
    + "  <div class='article-preview-modal-body'>"
    + "    <article class='preview-paper preview-paper-light' id='modal-preview-paper'>"
    + "      <div class='d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3'>"
    + "        <div class='d-flex align-items-center flex-wrap gap-2'>"
    + "          <span class='badge bg-secondary' id='modal-preview-category'></span>"
    + "          <span class='badge' id='modal-preview-stage'></span>"
    + "        </div>"
    + "        <span class='small opacity-75' id='modal-preview-stats'></span>"
    + "      </div>"
    + "      <h2 class='h3 fw-bold mb-2' id='modal-preview-title'></h2>"
    + "      <div class='d-flex align-items-center gap-2 mb-3 small opacity-75'>"
    + "        <span class='badge rounded-circle p-1' id='modal-preview-avatar' style='width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center;'></span>"
    + "        <span class='fw-semibold' id='modal-preview-author'></span>"
    + "      </div>"
    + "      <div class='preview-abstract-box mb-3' id='modal-preview-abstract'></div>"
    + "      <hr class='opacity-25 my-3'>"
    + "      <div class='preview-article-body' id='modal-preview-body'></div>"
    + "    </article>"
    + "  </div>"
    + "  <div class='d-flex justify-content-between align-items-center flex-wrap gap-2 px-3 px-md-4 py-3 border-top border-secondary bg-black'>"
    + "    <button type='button' class='btn btn-outline-secondary btn-sm rounded-pill px-3' onclick='closeArticlePreviewModal()'>Close</button>"
    + "    <a href='editor.html' class='btn btn-orange btn-sm rounded-pill px-3 fw-bold' id='modal-preview-edit-link'><i class='bi bi-pencil-square me-1'></i>Open in Live Editor</a>"
    + "  </div>"
    + "</div>";

  overlay.addEventListener("click", function (event) {
    if (event.target === overlay) {
      closeArticlePreviewModal();
    }
  });

  document.body.appendChild(overlay);
  return overlay;
}

function setModalPreviewTheme(theme) {
  currentModalTheme = theme === "dark" ? "dark" : "light";
  const paper = document.getElementById("modal-preview-paper");
  const lightBtn = document.getElementById("modal-theme-light");
  const darkBtn = document.getElementById("modal-theme-dark");

  if (paper) {
    paper.classList.toggle("preview-paper-light", currentModalTheme === "light");
    paper.classList.toggle("preview-paper-dark", currentModalTheme === "dark");
  }
  if (lightBtn) {
    lightBtn.className = currentModalTheme === "light" ? "btn btn-light active" : "btn btn-outline-secondary text-white";
  }
  if (darkBtn) {
    darkBtn.className = currentModalTheme === "dark" ? "btn btn-secondary active" : "btn btn-outline-secondary text-white";
  }
}

function openArticlePreviewModal(id) {
  const articles = getArticles();
  let target = null;
  for (let i = 0; i < articles.length; i++) {
    if (articles[i].id === id) {
      target = articles[i];
      break;
    }
  }
  if (!target) {
    return;
  }

  const overlay = ensurePreviewModal();
  const stageMeta = getStageMeta(target.stage);
  const authorMeta = getAuthorMeta(target.author);
  const stats = getReadingStats(target.content);

  document.getElementById("modal-preview-category").textContent = target.category || "General";
  const stageEl = document.getElementById("modal-preview-stage");
  stageEl.className = "badge " + stageMeta.badgeClass;
  stageEl.innerHTML = "<i class='bi " + stageMeta.iconClass + " me-1'></i>" + escapeHtml(stageMeta.label);

  document.getElementById("modal-preview-stats").textContent = stats.words + " words • " + stats.minutesLabel;
  document.getElementById("modal-preview-title").textContent = target.title || "Untitled Article";

  const avatarEl = document.getElementById("modal-preview-avatar");
  avatarEl.className = "badge rounded-circle " + authorMeta.colorClass + " p-1";
  avatarEl.textContent = authorMeta.initial;
  document.getElementById("modal-preview-author").textContent = authorMeta.name;

  const abstractEl = document.getElementById("modal-preview-abstract");
  if (target.abstract && target.abstract.trim() !== "") {
    abstractEl.textContent = target.abstract;
    abstractEl.style.display = "block";
  } else {
    abstractEl.style.display = "none";
  }

  document.getElementById("modal-preview-body").innerHTML = formatArticleMarkdown(target.content);
  document.getElementById("modal-preview-edit-link").setAttribute("href", "editor.html?id=" + target.id);

  setModalPreviewTheme(currentModalTheme);
  overlay.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeArticlePreviewModal() {
  const overlay = document.getElementById("article-preview-overlay");
  if (overlay) {
    overlay.classList.remove("open");
    document.body.style.overflow = "";
  }
}

function setChecklistItem(id, passed, label) {
  const el = document.getElementById(id);
  if (!el) {
    return;
  }
  const icon = passed ? "<i class='bi bi-check-circle-fill text-success'></i>" : "<i class='bi bi-circle text-secondary'></i>";
  el.className = "list-group-item card-dark small py-2 border-secondary d-flex align-items-center gap-2 " + (passed ? "text-white" : "text-secondary");
  el.innerHTML = icon + " " + escapeHtml(label);
}

function updateLivePreview() {
  const titleEl = document.getElementById("article-title");
  if (!titleEl) {
    return;
  }

  const title = titleEl.value;
  const author = document.getElementById("article-author").value;
  const category = document.getElementById("article-category").value;
  const stage = document.getElementById("article-stage").value;
  const abstract = document.getElementById("article-abstract").value;
  const content = document.getElementById("article-content").value;

  const previewTitle = document.getElementById("live-preview-title");
  if (previewTitle) {
    previewTitle.textContent = title.trim() !== "" ? title : "Untitled Article";
    previewTitle.classList.toggle("opacity-50", title.trim() === "");
  }

  const authorMeta = getAuthorMeta(author);
  const previewAuthor = document.getElementById("live-preview-author");
  const previewAvatar = document.getElementById("live-preview-author-avatar");
  if (previewAuthor) {
    previewAuthor.textContent = authorMeta.name;
  }
  if (previewAvatar) {
    previewAvatar.className = "badge rounded-circle " + authorMeta.colorClass + " p-1";
    previewAvatar.textContent = authorMeta.initial;
  }

  const previewCategory = document.getElementById("live-preview-category");
  if (previewCategory) {
    previewCategory.textContent = category;
  }

  const stageMeta = getStageMeta(stage);
  const previewStage = document.getElementById("live-preview-stage");
  if (previewStage) {
    previewStage.className = "badge " + stageMeta.badgeClass;
    previewStage.innerHTML = "<i class='bi " + stageMeta.iconClass + " me-1'></i>" + escapeHtml(stageMeta.label);
  }

  const previewAbstract = document.getElementById("live-preview-abstract");
  if (previewAbstract) {
    const hasAbstract = abstract.trim() !== "";
    previewAbstract.textContent = hasAbstract ? abstract : "Your short abstract will appear here as you type.";
    previewAbstract.classList.toggle("opacity-50", !hasAbstract);
  }

  const previewBody = document.getElementById("live-preview-body");
  if (previewBody) {
    previewBody.innerHTML = formatArticleMarkdown(content);
  }

  const stats = getReadingStats(content);
  const charEl = document.getElementById("editor-char-count");
  if (charEl) {
    charEl.textContent = stats.chars + " chars";
  }

  const wordCountEl = document.getElementById("live-preview-word-count");
  if (wordCountEl) {
    wordCountEl.innerHTML = "<i class='bi bi-file-text me-1'></i>" + stats.words + (stats.words === 1 ? " word" : " words") + " &bull; " + stats.minutesLabel;
  }

  const syncEl = document.getElementById("live-preview-sync-status");
  if (syncEl) {
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    syncEl.innerHTML = "<i class='bi bi-check2-all text-success me-1'></i>Synced " + escapeHtml(timeStr);
  }

  const hasTitle = title.trim().length >= 3;
  const hasAbstract = abstract.trim().length >= 10;
  const hasContent = content.trim().length >= 20;
  const hasStage = Boolean(category && stage);

  setChecklistItem("check-title", hasTitle, "Clear descriptive article title");
  setChecklistItem("check-abstract", hasAbstract, "Concise abstract summary (10+ chars)");
  setChecklistItem("check-content", hasContent, "Article body content written (20+ chars)");
  setChecklistItem("check-stage", hasStage, "Category & workflow stage set (" + stage + ")");

  const readyCount = (hasTitle ? 1 : 0) + (hasAbstract ? 1 : 0) + (hasContent ? 1 : 0) + (hasStage ? 1 : 0);
  const progressBadge = document.getElementById("checklist-progress-badge");
  if (progressBadge) {
    progressBadge.textContent = readyCount + "/4 Ready";
    progressBadge.className = "badge " + (readyCount === 4 ? "bg-success" : "bg-secondary");
  }
}

function insertFormatting(prefix, suffix) {
  const textarea = document.getElementById("article-content");
  if (!textarea) {
    return;
  }

  const start = textarea.selectionStart || 0;
  const end = textarea.selectionEnd || 0;
  const value = textarea.value;
  const selected = value.slice(start, end) || "text";
  const replacement = prefix + selected + suffix;

  textarea.value = value.slice(0, start) + replacement + value.slice(end);
  textarea.focus();

  const cursorStart = start + prefix.length;
  const cursorEnd = cursorStart + selected.length;
  textarea.setSelectionRange(cursorStart, cursorEnd);
  updateLivePreview();
}

function setEditorViewMode(mode) {
  const formCol = document.getElementById("editor-form-col");
  const previewCol = document.getElementById("editor-preview-col");
  if (!formCol || !previewCol) {
    return;
  }

  if (mode === "edit") {
    formCol.className = "col-12";
    previewCol.className = "d-none";
  } else if (mode === "preview") {
    formCol.className = "d-none";
    previewCol.className = "col-12";
  } else {
    formCol.className = "col-12 col-lg-6";
    previewCol.className = "col-12 col-lg-6";
  }

  const buttons = document.querySelectorAll("#editor-view-switcher button");
  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i];
    const isActive = btn.getAttribute("data-editor-view") === mode;
    btn.className = isActive ? "btn btn-orange active" : "btn btn-outline-secondary text-white";
  }
}

function setPreviewViewport(viewport) {
  const container = document.getElementById("live-preview-viewport");
  if (!container) {
    return;
  }

  container.classList.remove("viewport-tablet", "viewport-mobile");
  if (viewport === "tablet") {
    container.classList.add("viewport-tablet");
  } else if (viewport === "mobile") {
    container.classList.add("viewport-mobile");
  }

  const buttons = document.querySelectorAll("#preview-viewport-switcher button");
  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i];
    const isActive = btn.getAttribute("data-viewport") === viewport;
    btn.className = isActive ? "btn btn-secondary active" : "btn btn-outline-secondary text-white";
  }
}

function setPreviewTheme(theme) {
  const paper = document.getElementById("live-preview-paper");
  if (!paper) {
    return;
  }

  const isDark = theme === "dark";
  paper.classList.toggle("preview-paper-light", !isDark);
  paper.classList.toggle("preview-paper-dark", isDark);

  const buttons = document.querySelectorAll("#preview-theme-switcher button");
  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i];
    const btnTheme = btn.getAttribute("data-theme");
    const isActive = btnTheme === theme;
    if (isActive) {
      btn.className = btnTheme === "light" ? "btn btn-light active" : "btn btn-secondary active";
    } else {
      btn.className = "btn btn-outline-secondary text-white";
    }
  }
}

function setupEditor() {
  const form = document.getElementById("article-form");
  if (!form) {
    return;
  }

  const editIdStr = getQueryParameter("id");
  let isEditing = false;
  const articles = getArticles();

  if (editIdStr !== null && editIdStr !== "") {
    const editId = parseInt(editIdStr, 10);
    for (let i = 0; i < articles.length; i++) {
      if (articles[i].id === editId) {
        const art = articles[i];
        document.getElementById("article-id").value = art.id;
        document.getElementById("article-title").value = art.title;
        document.getElementById("article-author").value = art.author;
        document.getElementById("article-category").value = art.category;
        document.getElementById("article-stage").value = art.stage;
        document.getElementById("article-abstract").value = art.abstract;
        document.getElementById("article-content").value = art.content;
        isEditing = true;

        const heading = document.getElementById("editor-header-title");
        if (heading) {
          heading.textContent = "Edit Article #" + art.id;
        }
        const submitBtn = document.getElementById("btn-submit");
        if (submitBtn) {
          submitBtn.innerHTML = "<i class='bi bi-check2-circle me-1'></i> Save Changes";
        }
        break;
      }
    }
  }

  if (!isEditing) {
    const idInput = document.getElementById("article-id");
    if (idInput) {
      idInput.value = "";
    }
  }

  const liveFieldIds = [
    "article-title",
    "article-author",
    "article-category",
    "article-stage",
    "article-abstract",
    "article-content"
  ];
  for (let i = 0; i < liveFieldIds.length; i++) {
    const field = document.getElementById(liveFieldIds[i]);
    if (field) {
      field.addEventListener("input", updateLivePreview);
      field.addEventListener("change", updateLivePreview);
    }
  }

  updateLivePreview();

  form.onsubmit = function (event) {
    event.preventDefault();
    saveArticleFromInputs(null);
  };

  const draftBtn = document.getElementById("btn-save-draft");
  if (draftBtn) {
    draftBtn.onclick = function () {
      saveArticleFromInputs("Draft");
    };
  }
}

function saveArticleFromInputs(overrideStage) {
  const title = document.getElementById("article-title").value;
  const author = document.getElementById("article-author").value;
  const category = document.getElementById("article-category").value;
  let stage = document.getElementById("article-stage").value;
  const abstract = document.getElementById("article-abstract").value;
  const content = document.getElementById("article-content").value;
  const idVal = document.getElementById("article-id").value;

  if (overrideStage) {
    stage = overrideStage;
  }

  if (title.trim() === "") {
    alert("Please enter an article title.");
    return;
  }

  const articles = getArticles();

  if (idVal !== "") {
    const targetId = parseInt(idVal, 10);
    for (let i = 0; i < articles.length; i++) {
      if (articles[i].id === targetId) {
        articles[i].title = title;
        articles[i].author = author;
        articles[i].category = category;
        articles[i].stage = stage;
        articles[i].abstract = abstract;
        articles[i].content = content;
        break;
      }
    }
  } else {
    let maxId = 0;
    for (let i = 0; i < articles.length; i++) {
      if (articles[i].id > maxId) {
        maxId = articles[i].id;
      }
    }
    const newArticle = {
      id: maxId + 1,
      title: title,
      author: author,
      category: category,
      stage: stage,
      abstract: abstract,
      content: content
    };
    articles.push(newArticle);
  }

  saveArticles(articles);
  window.location.href = "dashboard.html";
}

function renderIndexPreview() {
  const articles = getArticles();
  let reviewCount = 0;
  let publishedCount = 0;

  for (let i = 0; i < articles.length; i++) {
    if (articles[i].stage === "In Review") {
      reviewCount++;
    } else if (articles[i].stage === "Published") {
      publishedCount++;
    }
  }

  const reviewCountEl = document.getElementById("preview-review-count");
  if (reviewCountEl) {
    reviewCountEl.innerHTML = "<i class='bi bi-clock me-1'></i>" + reviewCount + " Pending Review";
  }

  const publishedCountEl = document.getElementById("preview-published-count");
  if (publishedCountEl) {
    publishedCountEl.innerHTML = "<i class='bi bi-check-circle me-1'></i>" + publishedCount + " Published";
  }

  const tbody = document.getElementById("preview-table-body");
  if (tbody) {
    let html = "";
    const limit = Math.min(articles.length, 3);

    for (let i = 0; i < limit; i++) {
      const art = articles[i];
      const stageMeta = getStageMeta(art.stage);

      html += "<tr>";
      html += "<td data-label='Article'><span class='fw-bold text-dark'>" + escapeHtml(art.title) + "</span><div class='text-secondary small'>" + escapeHtml(art.abstract) + "</div></td>";
      html += "<td data-label='Category'><span class='badge bg-light text-dark border'>" + escapeHtml(art.category) + "</span></td>";
      html += "<td data-label='Author'>" + escapeHtml(art.author) + "</td>";
      html += "<td data-label='Stage'><span class='badge " + stageMeta.badgeClass + "'><i class='bi " + stageMeta.iconClass + " me-1'></i>" + escapeHtml(stageMeta.label) + "</span></td>";
      html += "<td data-label='Action'><div class='d-inline-flex flex-wrap justify-content-end gap-1'>"
        + "<button type='button' class='btn btn-outline-dark btn-sm rounded-pill px-3' onclick='openArticlePreviewModal(" + art.id + ")'><i class='bi bi-eye me-1'></i>Preview</button>"
        + "<a href='editor.html?id=" + art.id + "' class='btn btn-orange btn-sm rounded-pill px-3'>Edit</a>"
        + "</div></td>";
      html += "</tr>";
    }

    if (articles.length === 0) {
      html = "<tr><td colspan='5' class='text-center text-secondary py-3 empty-row'>No articles published yet.</td></tr>";
    }

    tbody.innerHTML = html;
  }
}

function getAuthSession() {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.loggedIn === true && parsed.username) {
      return parsed;
    }
  } catch (err) {
    // Ignore malformed auth session
  }
  return null;
}

function setAuthSession(username) {
  const session = {
    loggedIn: true,
    username: username,
    loggedInAt: new Date().toISOString()
  };
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
}

function clearAuthSession() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

function logoutUser() {
  clearAuthSession();
  window.location.href = "login.html";
}

function getSafeNextUrl() {
  const nextRaw = getQueryParameter("next");
  if (!nextRaw) {
    return "dashboard.html";
  }
  const parts = nextRaw.split("?");
  const pageName = parts[0];
  if (ALLOWED_REDIRECT_PAGES.indexOf(pageName) === -1) {
    return "dashboard.html";
  }
  return parts.length > 1 && parts[1] !== "" ? pageName + "?" + parts[1] : pageName;
}

function getCurrentRelativePage() {
  const pathParts = (window.location.pathname || "").split("/");
  const pageName = pathParts[pathParts.length - 1] || "dashboard.html";
  return pageName + (window.location.search || "");
}

function enforceStudioAuth() {
  const body = document.body;
  if (!body || body.getAttribute("data-requires-auth") !== "true") {
    return true;
  }
  const session = getAuthSession();
  if (!session) {
    const target = getCurrentRelativePage();
    window.location.replace("login.html?next=" + encodeURIComponent(target));
    return false;
  }

  const userEl = document.getElementById("sidebar-username");
  const avatarEl = document.getElementById("sidebar-avatar");
  if (userEl) {
    userEl.textContent = session.username;
  }
  if (avatarEl) {
    avatarEl.textContent = session.username.charAt(0).toUpperCase();
  }
  return true;
}

function updateLandingAuthUI() {
  const navAuthLink = document.getElementById("nav-auth-link");
  if (!navAuthLink) {
    return;
  }
  const session = getAuthSession();
  if (session) {
    navAuthLink.innerHTML = "<i class='bi bi-box-arrow-right me-1'></i>Logout (" + escapeHtml(session.username) + ")";
    navAuthLink.setAttribute("href", "#logout");
    navAuthLink.onclick = function (event) {
      event.preventDefault();
      logoutUser();
    };
  } else {
    navAuthLink.innerHTML = "<i class='bi bi-box-arrow-in-right me-1'></i>Login";
    navAuthLink.setAttribute("href", "login.html");
    navAuthLink.onclick = null;
  }
}

function fillDemoCredentials() {
  const userEl = document.getElementById("login-username");
  const passEl = document.getElementById("login-password");
  const errEl = document.getElementById("login-error");
  if (userEl) {
    userEl.value = VALID_LOGIN_ID;
  }
  if (passEl) {
    passEl.value = VALID_LOGIN_PASS;
  }
  if (errEl) {
    errEl.classList.add("d-none");
  }
}

function setupLoginPage() {
  const loginForm = document.getElementById("login-form");
  if (!loginForm) {
    return;
  }

  const session = getAuthSession();
  const alreadyBanner = document.getElementById("login-already-signed-in");
  const currentUserEl = document.getElementById("login-current-user");
  if (session && alreadyBanner) {
    alreadyBanner.classList.remove("d-none");
    if (currentUserEl) {
      currentUserEl.textContent = session.username;
    }
  }

  const toggleBtn = document.getElementById("toggle-password-btn");
  const passInput = document.getElementById("login-password");
  const toggleIcon = document.getElementById("toggle-password-icon");
  if (toggleBtn && passInput) {
    toggleBtn.addEventListener("click", function () {
      const show = passInput.type === "password";
      passInput.type = show ? "text" : "password";
      toggleBtn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      if (toggleIcon) {
        toggleIcon.className = show ? "bi bi-eye-slash" : "bi bi-eye";
      }
    });
  }

  loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const userEl = document.getElementById("login-username");
    const errorEl = document.getElementById("login-error");
    const errorTextEl = document.getElementById("login-error-text");

    const username = userEl ? userEl.value.trim() : "";
    const password = passInput ? passInput.value : "";

    if (username === VALID_LOGIN_ID && password === VALID_LOGIN_PASS) {
      if (errorEl) {
        errorEl.classList.add("d-none");
      }
      setAuthSession(username);
      window.location.href = getSafeNextUrl();
      return;
    }

    if (errorEl) {
      errorEl.classList.remove("d-none");
    }
    if (errorTextEl) {
      errorTextEl.textContent = "Invalid User ID or password. Please enter admin / admin.";
    }
    if (passInput) {
      passInput.value = "";
      passInput.focus();
    }
  });
}

document.addEventListener("DOMContentLoaded", function () {
  setupNavigation();
  if (!enforceStudioAuth()) {
    return;
  }
  updateLandingAuthUI();
  setupLoginPage();

  if (document.getElementById("articles-table-body")) {
    renderDashboard();
  }
  if (document.getElementById("board-draft-list")) {
    renderBoard("All");
  }
  if (document.getElementById("article-form")) {
    setupEditor();
  }
  if (document.getElementById("preview-table-body")) {
    renderIndexPreview();
  }
});

window.addEventListener("storage", function (event) {
  if (event.key === AUTH_STORAGE_KEY) {
    enforceStudioAuth();
    updateLandingAuthUI();
    return;
  }
  if (event.key !== "editorial_articles") {
    return;
  }
  if (document.getElementById("articles-table-body")) {
    renderDashboard();
  }
  if (document.getElementById("board-draft-list")) {
    renderBoard(currentTopicFilter);
  }
  if (document.getElementById("preview-table-body")) {
    renderIndexPreview();
  }
});
