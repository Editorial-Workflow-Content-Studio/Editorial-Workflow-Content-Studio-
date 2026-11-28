/*
  Editorial Studio shared library.
  Topics used: introduction, strings and math, decisions, loops,
  functions, arrays, objects, error handling, DOM, events,
  asynchronous JavaScript, Fetch API, and regular expressions.
*/
(function () {
  var STORAGE_KEY = "editorialStudio.v1";
  var WORDS_PER_MINUTE = 200;

  var AUTHORS = {
    Devansh: { initial: "D", color: "orange", role: "Editor" },
    Ayush: { initial: "A", color: "green", role: "Writer" },
    Ashutosh: { initial: "A", color: "blue", role: "Writer" }
  };

  var STATUSES = {
    draft: { label: "Draft", badge: "badge-draft", column: "Drafts" },
    review: { label: "In Review", badge: "badge-review", column: "In Review" },
    scheduled: { label: "Scheduled", badge: "badge-scheduled", column: "Scheduled" },
    published: { label: "Published", badge: "badge-published", column: "Published" }
  };

  var CATEGORIES = ["Technology", "Database", "Networking", "CS Core", "Programming"];

  var NEXT_STATUS = {
    draft: "review",
    review: "scheduled",
    scheduled: "published",
    published: null
  };

  var state = {
    user: "Devansh",
    articles: []
  };

  var bootPromise = null;

  function ArticleError(message, details) {
    this.name = "ArticleError";
    this.message = message;
    this.details = details || [message];
  }
  ArticleError.prototype = Object.create(Error.prototype);

  function countWords(text) {
    var cleaned = String(text || "").trim();
    if (!cleaned) {
      return 0;
    }
    return cleaned.split(/\s+/).length;
  }

  function readingMinutes(text) {
    var words = countWords(text);
    if (words === 0) {
      return 0;
    }
    return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
  }

  function toSlug(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/['"]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatStamp(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return "Unknown date";
    }
    var now = new Date();
    var startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var startDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var dayGap = Math.round((startToday.getTime() - startDate.getTime()) / 86400000);
    var time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (dayGap === 0) {
      return "Today, " + time;
    }
    if (dayGap === 1) {
      return "Yesterday, " + time;
    }
    if (dayGap > 1 && dayGap < 7) {
      return dayGap + " days ago";
    }
    return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  }

  function formatSchedule(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return "Unscheduled";
    }
    return date.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function defaultSchedule() {
    var date = new Date();
    date.setDate(date.getDate() + 1);
    date.setHours(10, 0, 0, 0);
    return date.toISOString();
  }

  function statusLabel(status) {
    return STATUSES[status] ? STATUSES[status].label : "Unknown";
  }

  function badgeClass(status) {
    return STATUSES[status] ? STATUSES[status].badge : "badge-draft";
  }

  function authorMeta(name) {
    return AUTHORS[name] || { initial: "?", color: "", role: "Contributor" };
  }

  function findArticle(id) {
    var numericId = Number(id);
    return state.articles.find(function (article) {
      return article.id === numericId;
    }) || null;
  }

  function nextId() {
    var max = 0;
    for (var i = 0; i < state.articles.length; i += 1) {
      if (state.articles[i].id > max) {
        max = state.articles[i].id;
      }
    }
    return max + 1;
  }

  function summarize(articles) {
    var counts = { draft: 0, review: 0, scheduled: 0, published: 0, total: articles.length };
    var words = articles.reduce(function (sum, article) {
      return sum + countWords(article.body);
    }, 0);
    var index;
    for (index = 0; index < articles.length; index += 1) {
      if (counts[articles[index].status] !== undefined) {
        counts[articles[index].status] += 1;
      }
    }
    return {
      counts: counts,
      words: words,
      average: articles.length ? Math.round(words / articles.length) : 0,
      publishedShare: articles.length ? Math.round((counts.published / articles.length) * 100) : 0
    };
  }

  function sortedByRecent(articles) {
    return articles.slice().sort(function (a, b) {
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }

  function searchArticles(articles, query, status, author) {
    var pattern = null;
    var term = String(query || "").trim();
    if (term) {
      pattern = new RegExp(escapeRegExp(term), "i");
    }
    return articles.filter(function (article) {
      var titleMatch = !pattern || pattern.test(article.title) || pattern.test(article.category);
      var statusMatch = !status || status === "all" || article.status === status;
      var authorMatch = !author || author === "all" || article.author === author;
      return titleMatch && statusMatch && authorMatch;
    });
  }

  function excerpt(body) {
    var plain = String(body || "").replace(/[#>*_-]/g, " ").replace(/\s+/g, " ").trim();
    if (plain.length <= 110) {
      return plain;
    }
    return plain.slice(0, 107).trim() + "...";
  }

  function inlineFormat(text) {
    var safe = escapeHtml(text);
    safe = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/__(.+?)__/g, "<u>$1</u>");
    safe = safe.replace(/\*(.+?)\*/g, "<em>$1</em>");
    return safe;
  }

  function previewHtml(source) {
    var lines = String(source || "").replace(/\r\n/g, "\n").split("\n");
    var html = "";
    var listOpen = false;
    var i;
    if (!String(source || "").trim()) {
      return "<p>Start writing to see a live preview.</p>";
    }
    for (i = 0; i < lines.length; i += 1) {
      var line = lines[i];
      if (/^\s*$/.test(line)) {
        if (listOpen) {
          html += "</ul>";
          listOpen = false;
        }
        continue;
      }
      var heading = line.match(/^#{1,3}\s+(.+)$/);
      var quote = line.match(/^>\s+(.+)$/);
      var bullet = line.match(/^[-*]\s+(.+)$/);
      if (bullet) {
        if (!listOpen) {
          html += "<ul>";
          listOpen = true;
        }
        html += "<li>" + inlineFormat(bullet[1]) + "</li>";
      } else if (listOpen) {
        html += "</ul>";
        listOpen = false;
      }
      if (heading) {
        html += "<h3>" + inlineFormat(heading[1]) + "</h3>";
      } else if (quote) {
        html += "<blockquote>" + inlineFormat(quote[1]) + "</blockquote>";
      } else if (!bullet) {
        html += "<p>" + inlineFormat(line) + "</p>";
      }
    }
    if (listOpen) {
      html += "</ul>";
    }
    return html;
  }

  function readStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.articles)) {
        throw new Error("Saved library is not in the expected shape.");
      }
      return {
        user: AUTHORS[parsed.user] ? parsed.user : "Devansh",
        articles: parsed.articles.map(normalizeArticle)
      };
    } catch (error) {
      console.error("Could not read saved articles.", error);
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
  }

  function normalizeArticle(input) {
    if (!input || typeof input !== "object") {
      throw new ArticleError("Each article must be an object.");
    }
    var title = String(input.title || "").trim();
    var status = String(input.status || "draft");
    if (!STATUSES[status]) {
      status = "draft";
    }
    var author = AUTHORS[input.author] ? input.author : "Devansh";
    var category = CATEGORIES.indexOf(input.category) >= 0 ? input.category : CATEGORIES[0];
    return {
      id: Number(input.id) || nextId(),
      title: title || "Untitled article",
      slug: toSlug(input.slug || title || "untitled"),
      category: category,
      author: author,
      status: status,
      scheduledAt: input.scheduledAt || null,
      updatedAt: input.updatedAt || new Date().toISOString(),
      body: String(input.body || "")
    };
  }

  function validateArticle(input) {
    var errors = [];
    var title = String(input.title || "").trim();
    var body = String(input.body || "").trim();
    var slug = toSlug(input.slug || title);
    var status = input.status || "draft";
    var category = input.category;
    var author = input.author;
    var scheduledAt = input.scheduledAt || null;

    if (title.length < 5) {
      errors.push("Title must be at least 5 characters.");
    }
    if (title && !/^[\w][\w\s.,:'&+-]{3,140}$/.test(title)) {
      errors.push("Use letters, numbers, and simple punctuation in the title.");
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      errors.push("Slug can only use lowercase letters, numbers, and hyphens.");
    }
    if (CATEGORIES.indexOf(category) === -1) {
      errors.push("Choose a category from the list.");
    }
    if (!AUTHORS[author]) {
      errors.push("Choose a project author.");
    }
    if (!STATUSES[status]) {
      errors.push("Choose a workflow status.");
    }
    if (countWords(body) < 15) {
      errors.push("Write at least 15 words in the article body.");
    }
    if (status === "scheduled") {
      if (!scheduledAt) {
        errors.push("Choose a publish date for a scheduled article.");
      } else if (new Date(scheduledAt).getTime() <= Date.now()) {
        errors.push("The scheduled time has to be in the future.");
      }
    } else {
      scheduledAt = null;
    }
    var duplicate = state.articles.some(function (article) {
      return article.slug === slug && article.id !== Number(input.id);
    });
    if (duplicate) {
      errors.push("Another article already uses that slug.");
    }
    if (errors.length) {
      throw new ArticleError(errors[0], errors);
    }
    return {
      title: title,
      slug: slug,
      category: category,
      author: author,
      status: status,
      scheduledAt: scheduledAt,
      body: body
    };
  }

  function persist() {
    return new Promise(function (resolve, reject) {
      window.setTimeout(function () {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            user: state.user,
            articles: state.articles
          }));
          resolve(state.articles.slice());
        } catch (error) {
          reject(new ArticleError("The browser blocked saving. " + error.message));
        }
      }, 80);
    });
  }

  async function loadSeedArticles() {
    var response = await fetch("data/articles.json");
    if (!response.ok) {
      throw new Error("Seed request failed with status " + response.status + ".");
    }
    var data = await response.json();
    if (!Array.isArray(data)) {
      throw new Error("Seed file must contain an array of articles.");
    }
    return data.map(normalizeArticle);
  }

  async function publishDueArticles() {
    var now = Date.now();
    var changed = false;
    var i;
    for (i = 0; i < state.articles.length; i += 1) {
      var article = state.articles[i];
      if (article.status === "scheduled" && article.scheduledAt && new Date(article.scheduledAt).getTime() <= now) {
        article.status = "published";
        article.scheduledAt = null;
        article.updatedAt = new Date().toISOString();
        changed = true;
      }
    }
    if (changed) {
      await persist();
    }
  }

  async function boot() {
    if (!bootPromise) {
      bootPromise = start();
    }
    await bootPromise;
    renderChrome();
    return state;
  }

  async function start() {
    var saved = readStore();
    if (saved) {
      state.user = saved.user;
      state.articles = saved.articles;
    } else {
      try {
        state.articles = await loadSeedArticles();
      } catch (error) {
        console.error("Fetch could not read the seed file. Using the embedded sample library.", error);
        state.articles = FALLBACK_ARTICLES.map(normalizeArticle);
      }
      await persist();
    }
    await publishDueArticles();
  }

  async function resetLibrary() {
    localStorage.removeItem(STORAGE_KEY);
    try {
      state.articles = await loadSeedArticles();
    } catch (error) {
      console.error(error);
      state.articles = FALLBACK_ARTICLES.map(normalizeArticle);
    }
    await persist();
    await publishDueArticles();
    return state.articles;
  }

  async function saveArticle(input) {
    var clean = validateArticle(input);
    var existing = input.id ? findArticle(input.id) : null;
    if (input.id && !existing) {
      throw new ArticleError("This article is no longer in the library.");
    }
    var article;
    if (existing) {
      Object.assign(existing, clean, {
        id: existing.id,
        updatedAt: new Date().toISOString()
      });
      article = existing;
    } else {
      article = Object.assign({
        id: nextId(),
        updatedAt: new Date().toISOString()
      }, clean);
      state.articles.push(article);
    }
    await persist();
    return article;
  }

  function setStatus(id, status) {
    var article = findArticle(id);
    if (!article) {
      throw new ArticleError("Article not found.");
    }
    if (!STATUSES[status]) {
      throw new ArticleError("Unknown workflow status.");
    }
    article.status = status;
    if (status === "scheduled") {
      if (!article.scheduledAt || new Date(article.scheduledAt).getTime() <= Date.now()) {
        article.scheduledAt = defaultSchedule();
      }
    } else {
      article.scheduledAt = null;
    }
    article.updatedAt = new Date().toISOString();
    return article;
  }

  async function commitStatus(id, status) {
    var article = setStatus(id, status);
    await persist();
    return article;
  }

  function removeArticle(id) {
    var index = state.articles.findIndex(function (article) {
      return article.id === Number(id);
    });
    if (index === -1) {
      throw new ArticleError("That article was already removed.");
    }
    var removed = state.articles.splice(index, 1)[0];
    return removed;
  }

  async function removeMany(ids) {
    var removed = [];
    ids.forEach(function (id) {
      var index = state.articles.findIndex(function (article) {
        return article.id === Number(id);
      });
      if (index >= 0) {
        removed.push(state.articles.splice(index, 1)[0]);
      }
    });
    await persist();
    return removed;
  }

  function advanceLabel(status) {
    switch (status) {
      case "draft":
        return "Submit";
      case "review":
        return "Schedule";
      case "scheduled":
        return "Publish";
      default:
        return "";
    }
  }

  function showToast(message, kind) {
    var wrap = document.querySelector(".toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "toast-wrap";
      document.body.appendChild(wrap);
    }
    var toast = document.createElement("div");
    toast.className = "toast" + (kind ? " " + kind : "");
    toast.textContent = message;
    wrap.appendChild(toast);
    window.setTimeout(function () {
      toast.remove();
    }, 2600);
  }

  function renderChrome() {
    var select = document.getElementById("current-user");
    var avatar = document.getElementById("user-avatar");
    var role = document.getElementById("user-role");
    if (!select) {
      return;
    }
    if (!select.dataset.ready) {
      var names = Object.keys(AUTHORS);
      var i;
      select.innerHTML = "";
      for (i = 0; i < names.length; i += 1) {
        var option = document.createElement("option");
        option.value = names[i];
        option.textContent = names[i];
        select.appendChild(option);
      }
      select.addEventListener("change", function () {
        state.user = select.value;
        paintUser();
        document.dispatchEvent(new CustomEvent("studio:user"));
        persist().catch(function (error) {
          showToast(error.message, "error");
        });
      });
      select.dataset.ready = "true";
    }
    select.value = state.user;
    paintUser();

    function paintUser() {
      var meta = authorMeta(state.user);
      if (avatar) {
        avatar.textContent = meta.initial;
        avatar.className = "user-avatar" + (meta.color ? " " + meta.color : "");
      }
      if (role) {
        role.textContent = meta.role;
      }
    }
  }

  function fillSelect(select, values, selected) {
    if (!select) {
      return;
    }
    select.innerHTML = "";
    values.forEach(function (value) {
      var option = document.createElement("option");
      if (typeof value === "string") {
        option.value = value;
        option.textContent = value;
      } else {
        option.value = value.value;
        option.textContent = value.label;
      }
      if (option.value === selected) {
        option.selected = true;
      }
      select.appendChild(option);
    });
  }

  var FALLBACK_ARTICLES = [
    { id: 1, title: "Web Development Trends in 2026", slug: "web-development-trends-in-2026", category: "Technology", author: "Devansh", status: "review", scheduledAt: null, updatedAt: "2026-11-28T04:45:00.000Z", body: "Web development has seen substantial growth in semantic HTML5 standards and modern CSS3 capabilities. Building responsive user interfaces without heavy external frameworks is a key focus for lightweight, accessible web applications.\n\n### Core Architecture Principles\n\nClean code structure, semantic tags, and modular styling make codebases easier to maintain and understand for development teams.\n\n> Writing readable code is just as important as writing functional code.\n\nIn this mini-project, we implemented pure HTML5 and CSS3 workflows to demonstrate core frontend engineering principles without third-party libraries." },
    { id: 2, title: "Database Normalization Guide", slug: "database-normalization-guide", category: "Database", author: "Ayush", status: "published", scheduledAt: null, updatedAt: "2026-11-27T11:00:00.000Z", body: "Normalization organizes tables so that each fact lives in one place. First normal form removes repeating groups. Second normal form makes every non-key column depend on the whole key. Third normal form removes columns that depend on other non-key columns.\n\n### Why it matters\n\nA normalized schema is easier to update and less likely to store conflicting copies of the same data.\n\n> If a phone number changes, it should change in exactly one row." },
    { id: 3, title: "Computer Networks Fundamentals", slug: "computer-networks-fundamentals", category: "Networking", author: "Ashutosh", status: "draft", scheduledAt: null, updatedAt: "2026-11-26T08:20:00.000Z", body: "A computer network lets devices share data using agreed rules called protocols. The OSI model splits that work into layers, from physical signals up to the application people actually use.\n\n### TCP and UDP\n\nTCP checks delivery and keeps packet order. UDP sends packets quickly and leaves checking to the application. Web pages usually ride on TCP, while live games often prefer UDP." },
    { id: 4, title: "Operating Systems Core Concepts", slug: "operating-systems-core-concepts", category: "CS Core", author: "Devansh", status: "scheduled", scheduledAt: "2026-12-05T04:30:00.000Z", updatedAt: "2026-11-25T09:10:00.000Z", body: "An operating system manages processes, memory, files, and devices so many programs can share one machine. The scheduler decides which process runs next. Paging splits memory into frames so programs do not need one continuous block.\n\n### Scheduling\n\nFirst-come first-served is simple. Round robin gives each process a short turn. Priority scheduling runs urgent work first, and it needs a plan so low-priority work still finishes." },
    { id: 5, title: "Object Oriented Programming with Java", slug: "object-oriented-programming-with-java", category: "Programming", author: "Ayush", status: "published", scheduledAt: null, updatedAt: "2026-09-20T06:00:00.000Z", body: "Java programs are built from objects that bundle data and the methods that use it. Encapsulation keeps fields private. Inheritance lets a new class reuse an existing one. Polymorphism lets one method call do different work depending on the real object.\n\n> A Student and a Teacher can both respond to describeRole, each in their own way." },
    { id: 6, title: "Data Structures and Algorithms Basics", slug: "data-structures-and-algorithms-basics", category: "CS Core", author: "Ashutosh", status: "draft", scheduledAt: null, updatedAt: "2026-09-18T07:40:00.000Z", body: "Data structures decide how values sit in memory, and algorithms decide the steps that process them. Arrays give fast index access. Linked lists make inserts cheaper. Stacks remove the latest item first, and queues remove the oldest item first.\n\n### Choosing one\n\nPick the structure that matches the operations you perform most often, then measure the result." },
    { id: 7, title: "Compiler Design Introduction", slug: "compiler-design-introduction", category: "CS Core", author: "Devansh", status: "review", scheduledAt: null, updatedAt: "2026-11-22T12:15:00.000Z", body: "A compiler translates source code into a form the machine can run. The front end scans characters into tokens, checks grammar, and builds a syntax tree. The back end walks that tree and emits instructions.\n\n### Phases\n\nLexical analysis, parsing, semantic checks, and code generation happen in order. Each phase passes a clearer structure to the next one." },
    { id: 8, title: "SQL Joins for Beginners", slug: "sql-joins-for-beginners", category: "Database", author: "Ayush", status: "published", scheduledAt: null, updatedAt: "2026-11-12T05:05:00.000Z", body: "Joins combine rows from two tables using a shared key. An inner join keeps only matches. A left join keeps every row from the first table and fills gaps with null when the second table has no match.\n\n### Example idea\n\nStudents and enrolments meet on student id. Without that key, the result is a useless product of every row with every row." },
    { id: 9, title: "How HTTP Requests Work", slug: "how-http-requests-work", category: "Networking", author: "Ashutosh", status: "draft", scheduledAt: null, updatedAt: "2026-11-20T03:30:00.000Z", body: "HTTP is the request and response language of the web. A browser sends a method, a path, and headers. The server answers with a status code and a body. GET reads a resource, POST sends a new one, and PUT replaces what is already stored.\n\n> Status 200 means success. Status 404 means the path was not found." },
    { id: 10, title: "A Practical Git Workflow", slug: "a-practical-git-workflow", category: "Technology", author: "Devansh", status: "review", scheduledAt: null, updatedAt: "2026-11-21T10:00:00.000Z", body: "Git records snapshots of a project so a team can experiment without losing the last good version. Commit small changes with a clear message. Branches isolate new work until it is ready to merge.\n\n### Daily habit\n\nPull the latest main branch, do the work, review the diff, and commit. A short history is easier to trust than one giant commit at the end of the week." },
    { id: 11, title: "Sorting Algorithms Compared", slug: "sorting-algorithms-compared", category: "CS Core", author: "Ashutosh", status: "scheduled", scheduledAt: "2026-12-12T05:00:00.000Z", updatedAt: "2026-11-19T02:45:00.000Z", body: "Sorting arranges values so later searches are cheaper. Bubble sort swaps neighbours and is easy to trace by hand. Merge sort splits the list, sorts the halves, and merges them back. Quick sort picks a pivot and partitions the rest.\n\n### Cost\n\nFor large lists, merge sort and quick sort do far less work than bubble sort. The right choice still depends on memory and how nearly sorted the input already is." }
  ];

  window.Studio = {
    boot: boot,
    state: state,
    authors: AUTHORS,
    statuses: STATUSES,
    categories: CATEGORIES,
    nextStatus: NEXT_STATUS,
    countWords: countWords,
    readingMinutes: readingMinutes,
    toSlug: toSlug,
    escapeHtml: escapeHtml,
    formatStamp: formatStamp,
    formatSchedule: formatSchedule,
    statusLabel: statusLabel,
    badgeClass: badgeClass,
    authorMeta: authorMeta,
    summarize: summarize,
    sortedByRecent: sortedByRecent,
    searchArticles: searchArticles,
    excerpt: excerpt,
    previewHtml: previewHtml,
    findArticle: findArticle,
    saveArticle: saveArticle,
    commitStatus: commitStatus,
    removeMany: removeMany,
    removeArticle: removeArticle,
    resetLibrary: resetLibrary,
    advanceLabel: advanceLabel,
    showToast: showToast,
    fillSelect: fillSelect,
    ArticleError: ArticleError
  };
})();
