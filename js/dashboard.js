(function () {
  function render() {
    var articles = Studio.state.articles;
    var stats = Studio.summarize(articles);
    var recent = Studio.sortedByRecent(articles).slice(0, 4);
    var welcome = document.getElementById("welcome-line");
    var recentBody = document.getElementById("recent-body");
    var pipeline = document.getElementById("pipeline-list");
    var notices = document.getElementById("notice-list");

    document.getElementById("stat-total").textContent = String(stats.counts.total);
    document.getElementById("stat-review").textContent = String(stats.counts.review);
    document.getElementById("stat-scheduled").textContent = String(stats.counts.scheduled);
    document.getElementById("stat-published").textContent = String(stats.counts.published);
    document.getElementById("stat-total-desc").textContent = stats.average + " words on average";
    document.getElementById("stat-published-desc").textContent = stats.publishedShare + "% of the library is live";
    welcome.textContent = "Welcome back, " + Studio.state.user + ". Counts come from articles saved in this browser.";

    recentBody.innerHTML = "";
    if (!recent.length) {
      recentBody.innerHTML = '<tr><td colspan="5" class="empty-note">No articles yet. Write the first one.</td></tr>';
    }
    recent.forEach(function (article) {
      var action = article.status === "draft" || article.status === "review" ? "Edit" : "View";
      var row = document.createElement("tr");
      row.innerHTML =
        "<td><strong>" + Studio.escapeHtml(article.title) + "</strong></td>" +
        "<td>" + Studio.escapeHtml(article.author) + "</td>" +
        "<td>" + Studio.escapeHtml(article.category) + "</td>" +
        '<td><span class="badge ' + Studio.badgeClass(article.status) + '">' + Studio.statusLabel(article.status) + "</span></td>" +
        '<td><a class="btn btn-sm' + (action === "Edit" ? " btn-primary" : "") + '" href="editor.html?id=' + article.id + '">' + action + "</a></td>";
      recentBody.appendChild(row);
    });

    pipeline.innerHTML = "";
    Object.keys(Studio.statuses).forEach(function (key) {
      var item = document.createElement("div");
      item.className = "pipeline-item";
      item.innerHTML =
        '<span class="pipeline-name">' + Studio.statuses[key].column + "</span>" +
        '<span class="pipeline-count">' + stats.counts[key] + "</span>";
      pipeline.appendChild(item);
    });

    notices.innerHTML = "";
    buildNotices(articles).forEach(function (notice) {
      var item = document.createElement("li");
      item.className = "notice-item";
      item.innerHTML = "<div><strong>" + Studio.escapeHtml(notice.title) + "</strong></div>" +
        '<div class="notice-date">' + Studio.escapeHtml(notice.detail) + "</div>";
      notices.appendChild(item);
    });
  }

  function buildNotices(articles) {
    var notes = [];
    var reviews = articles.filter(function (article) {
      return article.status === "review";
    });
    var scheduled = articles.filter(function (article) {
      return article.status === "scheduled";
    });
    var names = [];
    reviews.forEach(function (article) {
      if (names.indexOf(article.author) === -1) {
        names.push(article.author);
      }
    });
    if (reviews.length) {
      notes.push({
        title: reviews.length + " article" + (reviews.length === 1 ? "" : "s") + " waiting for review",
        detail: "Authors: " + names.join(", ")
      });
    }
    scheduled.forEach(function (article) {
      notes.push({
        title: article.title,
        detail: "Scheduled " + Studio.formatSchedule(article.scheduledAt)
      });
    });
    if (!notes.length) {
      notes.push({
        title: "Pipeline is clear",
        detail: "Nothing is waiting in review or on the schedule."
      });
    }
    return notes;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var resetButton = document.getElementById("reset-data");
    Studio.boot().then(render).catch(function (error) {
      Studio.showToast(error.message, "error");
    });
    document.addEventListener("studio:user", function () {
      var welcome = document.getElementById("welcome-line");
      if (welcome) {
        welcome.textContent = "Welcome back, " + Studio.state.user + ". Counts come from articles saved in this browser.";
      }
    });
    resetButton.addEventListener("click", function () {
      var ok = window.confirm("Replace the saved library with the sample articles?");
      if (!ok) {
        return;
      }
      Studio.resetLibrary().then(function () {
        render();
        Studio.showToast("Sample library restored.", "ok");
      }).catch(function (error) {
        Studio.showToast(error.message, "error");
      });
    });
  });
})();
