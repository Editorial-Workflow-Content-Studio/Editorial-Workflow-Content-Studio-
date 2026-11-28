(function () {
  var page = 1;
  var pageSize = 5;
  var selected = [];

  function currentFilters() {
    return {
      query: document.getElementById("search-input").value,
      status: document.getElementById("filter-status").value,
      author: document.getElementById("filter-author").value
    };
  }

  function filteredArticles() {
    var filters = currentFilters();
    return Studio.sortedByRecent(Studio.searchArticles(
      Studio.state.articles,
      filters.query,
      filters.status,
      filters.author
    ));
  }

  function render() {
    var matches = filteredArticles();
    var totalPages = Math.max(1, Math.ceil(matches.length / pageSize));
    var start;
    var pageItems;
    var tbody = document.getElementById("article-body");
    if (page > totalPages) {
      page = totalPages;
    }
    start = (page - 1) * pageSize;
    pageItems = matches.slice(start, start + pageSize);
    document.getElementById("article-count").textContent = String(matches.length);
    tbody.innerHTML = "";
    if (!pageItems.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-note">No articles match this search.</td></tr>';
    }
    pageItems.forEach(function (article) {
      var checked = selected.indexOf(article.id) >= 0 ? " checked" : "";
      var action = article.status === "draft" || article.status === "review" ? "Edit" : "View";
      var row = document.createElement("tr");
      row.innerHTML =
        '<td><input type="checkbox" data-select="' + article.id + '"' + checked + "></td>" +
        "<td><strong>" + Studio.escapeHtml(article.title) + "</strong></td>" +
        "<td>" + Studio.escapeHtml(article.category) + "</td>" +
        "<td>" + Studio.escapeHtml(article.author) + "</td>" +
        '<td><span class="badge ' + Studio.badgeClass(article.status) + '">' + Studio.statusLabel(article.status) + "</span></td>" +
        "<td>" + Studio.escapeHtml(Studio.formatStamp(article.updatedAt)) + "</td>" +
        '<td><a class="btn btn-sm' + (action === "Edit" ? " btn-primary" : "") + '" href="editor.html?id=' + article.id + '">' + action +
        '</a> <button type="button" class="btn btn-sm btn-danger" data-delete="' + article.id + '">Delete</button></td>';
      tbody.appendChild(row);
    });
    document.getElementById("page-summary").textContent = matches.length
      ? "Showing " + (start + 1) + " to " + Math.min(start + pageItems.length, matches.length) + " of " + matches.length + " articles"
      : "Showing 0 articles";
    renderPager(totalPages);
    syncSelectAll(pageItems);
    document.getElementById("bulk-delete").disabled = selected.length === 0;
  }

  function renderPager(totalPages) {
    var pager = document.getElementById("pager");
    var pageNumber = 1;
    pager.innerHTML = "";
    while (pageNumber <= totalPages) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "page-link" + (pageNumber === page ? " is-current" : "");
      button.textContent = String(pageNumber);
      button.dataset.page = String(pageNumber);
      pager.appendChild(button);
      pageNumber += 1;
    }
  }

  function syncSelectAll(pageItems) {
    var box = document.getElementById("select-all");
    if (!pageItems.length) {
      box.checked = false;
      return;
    }
    box.checked = pageItems.every(function (article) {
      return selected.indexOf(article.id) >= 0;
    });
  }

  function toggleSelected(id, on) {
    var index = selected.indexOf(id);
    if (on && index === -1) {
      selected.push(id);
    }
    if (!on && index >= 0) {
      selected.splice(index, 1);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var search = document.getElementById("search-input");
    var status = document.getElementById("filter-status");
    var author = document.getElementById("filter-author");
    var tbody = document.getElementById("article-body");

    Studio.boot().then(function () {
      var names = Object.keys(Studio.authors).map(function (name) {
        return { value: name, label: name };
      });
      names.unshift({ value: "all", label: "All Authors" });
      Studio.fillSelect(author, names, "all");
      var params = new URLSearchParams(window.location.search);
      if (params.get("saved")) {
        Studio.showToast("Article saved to the library.", "ok");
        history.replaceState({}, "", "content.html");
      }
      render();
    }).catch(function (error) {
      Studio.showToast(error.message, "error");
    });

    search.addEventListener("input", function () {
      page = 1;
      render();
    });
    status.addEventListener("change", function () {
      page = 1;
      render();
    });
    author.addEventListener("change", function () {
      page = 1;
      render();
    });
    document.getElementById("apply-filter").addEventListener("click", function () {
      page = 1;
      render();
    });
    document.getElementById("pager").addEventListener("click", function (event) {
      var button = event.target.closest("[data-page]");
      if (!button) {
        return;
      }
      page = Number(button.dataset.page);
      render();
    });
    document.getElementById("select-all").addEventListener("change", function (event) {
      var boxes = tbody.querySelectorAll("[data-select]");
      boxes.forEach(function (box) {
        box.checked = event.target.checked;
        toggleSelected(Number(box.dataset.select), event.target.checked);
      });
      document.getElementById("bulk-delete").disabled = selected.length === 0;
    });
    tbody.addEventListener("change", function (event) {
      var box = event.target.closest("[data-select]");
      if (!box) {
        return;
      }
      toggleSelected(Number(box.dataset.select), box.checked);
      render();
    });
    tbody.addEventListener("click", function (event) {
      var button = event.target.closest("[data-delete]");
      if (!button) {
        return;
      }
      var article = Studio.findArticle(button.dataset.delete);
      if (!article) {
        return;
      }
      if (!window.confirm('Delete "' + article.title + '"?')) {
        return;
      }
      Studio.removeMany([article.id]).then(function () {
        toggleSelected(article.id, false);
        render();
        Studio.showToast("Article deleted.", "ok");
      }).catch(function (error) {
        Studio.showToast(error.message, "error");
      });
    });
    document.getElementById("bulk-delete").addEventListener("click", function () {
      if (!selected.length) {
        return;
      }
      if (!window.confirm("Delete " + selected.length + " selected article(s)?")) {
        return;
      }
      var ids = selected.slice();
      Studio.removeMany(ids).then(function () {
        selected = [];
        render();
        Studio.showToast("Selected articles deleted.", "ok");
      }).catch(function (error) {
        Studio.showToast(error.message, "error");
      });
    });
  });
})();
