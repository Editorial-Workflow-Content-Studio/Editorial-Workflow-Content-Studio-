(function () {
  var draggedId = null;

  function render() {
    var author = document.getElementById("author-filter").value || "all";
    var visible = Studio.searchArticles(Studio.state.articles, "", "all", author);
    var columns = {
      draft: document.getElementById("col-draft"),
      review: document.getElementById("col-review"),
      scheduled: document.getElementById("col-scheduled"),
      published: document.getElementById("col-published")
    };
    document.getElementById("board-total").textContent = String(visible.length);
    Object.keys(columns).forEach(function (status) {
      var list = visible.filter(function (article) {
        return article.status === status;
      });
      document.getElementById("count-" + status).textContent = String(list.length);
      columns[status].innerHTML = "";
      if (!list.length) {
        columns[status].innerHTML = '<div class="empty-col">No articles in this stage.</div>';
        return;
      }
      list.forEach(function (article) {
        columns[status].appendChild(buildCard(article));
      });
    });
  }

  function buildCard(article) {
    var meta = Studio.authorMeta(article.author);
    var card = document.createElement("article");
    var next = Studio.nextStatus[article.status];
    var actionLabel = article.status === "review" ? "Review" : article.status === "draft" ? "Edit" : "View";
    var actionClass = article.status === "draft" || article.status === "review" ? "btn btn-sm btn-primary" : "btn btn-sm";
    var extra = "";
    card.className = "board-card";
    card.draggable = true;
    card.dataset.id = String(article.id);
    if (article.status === "scheduled") {
      extra = '<div class="meta-muted">' + Studio.escapeHtml(Studio.formatSchedule(article.scheduledAt)) + "</div>";
    } else if (article.status === "published") {
      extra = '<div class="meta-live">Live</div>';
    }
    if (next) {
      extra += '<button type="button" class="btn btn-sm" data-action="advance">' + Studio.advanceLabel(article.status) + "</button>";
    }
    card.innerHTML =
      '<div class="board-card-title">' + Studio.escapeHtml(article.title) + "</div>" +
      '<div class="board-card-desc">' + Studio.escapeHtml(Studio.excerpt(article.body)) + "</div>" +
      '<span class="badge badge-tag">' + Studio.escapeHtml(article.category) + "</span>" +
      '<div class="board-card-meta"><div class="author-chip"><span class="author-dot ' + meta.color + '">' +
      Studio.escapeHtml(meta.initial) + "</span><span>" + Studio.escapeHtml(article.author) + "</span></div>" +
      '<div class="card-actions">' + extra +
      '<a class="' + actionClass + '" href="editor.html?id=' + article.id + '">' + actionLabel + "</a></div></div>";

    card.addEventListener("dragstart", function () {
      draggedId = article.id;
      card.classList.add("is-dragging");
    });
    card.addEventListener("dragend", function () {
      draggedId = null;
      card.classList.remove("is-dragging");
    });
    card.addEventListener("click", function (event) {
      var button = event.target.closest("[data-action='advance']");
      if (!button || !next) {
        return;
      }
      moveArticle(article.id, next);
    });
    return card;
  }

  function moveArticle(id, status) {
    Studio.commitStatus(id, status).then(function (article) {
      render();
      Studio.showToast(article.title + " is now " + Studio.statusLabel(status) + ".", "ok");
    }).catch(function (error) {
      Studio.showToast(error.message, "error");
    });
  }

  function bindColumns() {
    var columns = document.querySelectorAll(".board-column");
    columns.forEach(function (column) {
      column.addEventListener("dragover", function (event) {
        event.preventDefault();
        column.classList.add("is-over");
      });
      column.addEventListener("dragleave", function () {
        column.classList.remove("is-over");
      });
      column.addEventListener("drop", function (event) {
        event.preventDefault();
        column.classList.remove("is-over");
        if (!draggedId) {
          return;
        }
        moveArticle(draggedId, column.dataset.status);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var filter = document.getElementById("author-filter");
    Studio.boot().then(function () {
      var names = Object.keys(Studio.authors).map(function (name) {
        return { value: name, label: name };
      });
      names.unshift({ value: "all", label: "All Authors" });
      Studio.fillSelect(filter, names, "all");
      bindColumns();
      render();
    }).catch(function (error) {
      Studio.showToast(error.message, "error");
    });
    filter.addEventListener("change", render);
  });
})();
