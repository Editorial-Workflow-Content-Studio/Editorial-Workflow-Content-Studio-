(function () {
  var articleId = null;
  var slugEdited = false;
  var snapshot = null;

  function queryId() {
    var value = Number(new URLSearchParams(window.location.search).get("id"));
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  function field(id) {
    return document.getElementById(id);
  }

  function readForm(statusOverride) {
    var status = statusOverride || field("article-status").value;
    return {
      id: articleId,
      title: field("article-title").value,
      slug: field("article-slug").value,
      category: field("article-category").value,
      author: field("article-author").value,
      status: status,
      scheduledAt: status === "scheduled" ? fromLocalDate(field("article-schedule").value) : null,
      body: field("article-body").value
    };
  }

  function fromLocalDate(value) {
    if (!value) {
      return null;
    }
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return date.toISOString();
  }

  function toLocalInput(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    var local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  function showErrors(error) {
    var box = field("form-alert");
    var details = error.details || [error.message];
    box.hidden = false;
    box.innerHTML = "<strong>Fix these items before saving.</strong><ul>" +
      details.map(function (item) {
        return "<li>" + Studio.escapeHtml(item) + "</li>";
      }).join("") + "</ul>";
  }

  function clearErrors() {
    field("form-alert").hidden = true;
  }

  function updateScheduleVisibility() {
    var scheduled = field("article-status").value === "scheduled";
    field("schedule-group").hidden = !scheduled;
  }

  function updatePreview() {
    var title = field("article-title").value.trim() || "Untitled article";
    var words = Studio.countWords(field("article-body").value);
    var minutes = Studio.readingMinutes(field("article-body").value);
    field("preview-title").textContent = title;
    field("preview-meta").innerHTML = "By <strong>" + Studio.escapeHtml(field("article-author").value) +
      "</strong> | Category: <strong>" + Studio.escapeHtml(field("article-category").value) +
      "</strong> | Status: <strong>" + Studio.escapeHtml(Studio.statusLabel(field("article-status").value)) + "</strong>";
    field("preview-body").innerHTML = Studio.previewHtml(field("article-body").value);
    field("word-count").textContent = words + (words === 1 ? " word" : " words");
    field("reading-time").textContent = minutes ? minutes + " min read" : "Empty draft";
  }

  function fillForm(article) {
    field("article-title").value = article ? article.title : "";
    field("article-slug").value = article ? article.slug : "";
    field("article-body").value = article ? article.body : "";
    Studio.fillSelect(field("article-category"), Studio.categories, article ? article.category : Studio.categories[0]);
    Studio.fillSelect(field("article-author"), Object.keys(Studio.authors), article ? article.author : Studio.state.user);
    Studio.fillSelect(field("article-status"), Object.keys(Studio.statuses).map(function (key) {
      return { value: key, label: Studio.statuses[key].label };
    }), article ? article.status : "draft");
    field("article-schedule").value = article && article.scheduledAt ? toLocalInput(article.scheduledAt) : "";
    slugEdited = Boolean(article);
    field("editor-heading").textContent = article ? "Edit Article" : "Article Editor";
    field("editor-subheading").textContent = article
      ? "Update this story and send it through the workflow."
      : "Write a new story and save it into the browser library.";
    updateScheduleVisibility();
    updatePreview();
  }

  function wrapSelection(before, after, placeholder) {
    var area = field("article-body");
    var start = area.selectionStart;
    var end = area.selectionEnd;
    var selected = area.value.slice(start, end) || placeholder;
    area.value = area.value.slice(0, start) + before + selected + after + area.value.slice(end);
    area.focus();
    area.selectionStart = start + before.length;
    area.selectionEnd = start + before.length + selected.length;
    updatePreview();
  }

  function save(statusOverride) {
    clearErrors();
    if (statusOverride) {
      field("article-status").value = statusOverride;
      updateScheduleVisibility();
    }
    Studio.saveArticle(readForm(statusOverride)).then(function (article) {
      window.location.href = "content.html?saved=" + article.id;
    }).catch(function (error) {
      showErrors(error);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    Studio.boot().then(function () {
      articleId = queryId();
      if (articleId) {
        snapshot = Studio.findArticle(articleId);
        if (!snapshot) {
          Studio.showToast("That article was not found. Starting a new draft.", "error");
          articleId = null;
        }
      }
      fillForm(snapshot);
    }).catch(function (error) {
      Studio.showToast(error.message, "error");
    });

    field("article-title").addEventListener("input", function () {
      if (!slugEdited) {
        field("article-slug").value = Studio.toSlug(field("article-title").value);
      }
      updatePreview();
    });
    field("article-slug").addEventListener("input", function () {
      slugEdited = true;
      field("article-slug").value = Studio.toSlug(field("article-slug").value);
    });
    ["article-body", "article-category", "article-author", "article-status"].forEach(function (id) {
      field(id).addEventListener("input", function () {
        updateScheduleVisibility();
        updatePreview();
      });
      field(id).addEventListener("change", function () {
        updateScheduleVisibility();
        updatePreview();
      });
    });
    document.querySelectorAll("[data-before]").forEach(function (button) {
      button.addEventListener("click", function () {
        wrapSelection(button.dataset.before, button.dataset.after || "", button.dataset.placeholder || "text");
      });
    });
    field("clear-editor").addEventListener("click", function () {
      slugEdited = Boolean(snapshot);
      fillForm(snapshot);
      clearErrors();
    });
    document.querySelectorAll("[data-save]").forEach(function (button) {
      button.addEventListener("click", function () {
        var mode = button.dataset.save;
        if (mode === "keep") {
          save(null);
        } else {
          save(mode);
        }
      });
    });
    document.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        save(null);
      }
    });
  });
})();
