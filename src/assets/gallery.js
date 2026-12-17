(function () {
  "use strict";

  var dialog = document.querySelector("[data-gallery-dialog]");
  var links = Array.from(document.querySelectorAll("[data-gallery-open]"));

  if (dialog && typeof dialog.showModal === "function" && links.length) {
    var fallbackNote = document.querySelector("[data-gallery-fallback]");
    if (fallbackNote) fallbackNote.hidden = true;
    var stage = dialog.querySelector("[data-gallery-stage]");
    var title = dialog.querySelector("[data-gallery-title]");
    var caption = dialog.querySelector("[data-gallery-caption]");
    var counter = dialog.querySelector("[data-gallery-count]");
    var error = dialog.querySelector("[data-gallery-error]");
    var original = dialog.querySelector("[data-gallery-original]");
    var previous = dialog.querySelector("[data-gallery-prev]");
    var next = dialog.querySelector("[data-gallery-next]");
    var close = dialog.querySelector("[data-gallery-close]");
    var activeIndex = 0;
    var opener;
    var savedOverflow;
    var touchStart;

    function clearMedia() {
      var video = stage.querySelector("video");
      if (video) video.pause();
      stage.replaceChildren();
    }

    function render(index) {
      activeIndex = (index + links.length) % links.length;
      var link = links[activeIndex];
      clearMedia();
      error.hidden = true;
      var isVideo = link.dataset.mediaType === "video";
      var media = document.createElement(isVideo ? "video" : "img");
      media.src = link.href;
      if (isVideo) {
        media.controls = true;
        media.playsInline = true;
        media.preload = "metadata";
        media.setAttribute("aria-label", link.dataset.mediaAlt);
        if (link.dataset.mediaPoster) media.poster = link.dataset.mediaPoster;
        if (link.dataset.mediaCaptions) {
          var track = document.createElement("track");
          track.kind = "captions";
          track.src = link.dataset.mediaCaptions;
          track.srclang = "en";
          track.label = "English";
          media.appendChild(track);
        }
      } else {
        media.alt = link.dataset.mediaAlt;
        if (link.dataset.photoId) media.dataset.photoId = link.dataset.photoId;
      }
      media.addEventListener("error", function () { error.hidden = false; });
      stage.appendChild(media);
      title.textContent = link.dataset.mediaTitle;
      caption.textContent = link.dataset.mediaCaption;
      counter.textContent = (activeIndex + 1) + " of " + links.length;
      original.href = link.href;
      previous.disabled = next.disabled = links.length < 2;
    }

    links.forEach(function (link, index) {
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        opener = link;
        savedOverflow = document.body.style.overflow;
        render(index);
        dialog.showModal();
        document.body.style.overflow = "hidden";
        close.focus();
        if (window.umami && typeof window.umami.track === "function") {
          window.umami.track("gallery_opened", { type: link.dataset.mediaType });
        }
      });
    });

    previous.addEventListener("click", function () { render(activeIndex - 1); });
    next.addEventListener("click", function () { render(activeIndex + 1); });
    close.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("close", function () {
      clearMedia();
      document.body.style.overflow = savedOverflow || "";
      if (opener) opener.focus({ preventScroll: true });
    });
    dialog.addEventListener("keydown", function (event) {
      if (event.target.tagName === "VIDEO") return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        render(activeIndex + (event.key === "ArrowRight" ? 1 : -1));
      }
    });
    dialog.addEventListener("click", function (event) {
      if (event.target !== dialog) return;
      var rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    stage.addEventListener("touchstart", function (event) {
      if (event.touches.length !== 1 || event.target.tagName === "VIDEO") { touchStart = null; return; }
      touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }, { passive: true });
    stage.addEventListener("touchend", function (event) {
      if (!touchStart || !event.changedTouches.length) return;
      var dx = event.changedTouches[0].clientX - touchStart.x;
      var dy = event.changedTouches[0].clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) render(activeIndex + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  var instagramLoader;
  function loadInstagram() {
    if (window.instgrm && window.instgrm.Embeds) return Promise.resolve();
    if (instagramLoader) return instagramLoader;
    instagramLoader = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      var timer = setTimeout(function () { script.remove(); reject(new Error("Instagram preview timed out")); }, 12000);
      script.src = "https://www.instagram.com/embed.js";
      script.async = true;
      script.onload = function () {
        clearTimeout(timer);
        if (window.instgrm && window.instgrm.Embeds) resolve();
        else reject(new Error("Instagram preview is unavailable"));
      };
      script.onerror = function () { clearTimeout(timer); script.remove(); reject(new Error("Instagram preview is unavailable")); };
      document.head.appendChild(script);
    }).catch(function (error) { instagramLoader = null; throw error; });
    return instagramLoader;
  }

  document.querySelectorAll("[data-social-post]").forEach(function (post) {
    var button = post.querySelector("[data-social-load]");
    var preview = post.querySelector("[data-social-preview]");
    var status = post.querySelector("[data-social-status]");
    var url;
    try { url = new URL(post.dataset.postUrl); } catch (error) { return; }
    var instagram = post.dataset.provider === "instagram" && url.hostname === "www.instagram.com" && /^\/(p|reel)\/[\w-]+\/$/.test(url.pathname);
    var facebook = post.dataset.provider === "facebook" && url.hostname === "www.facebook.com" && /^\/YarraRiverDragons\/videos\/\d+\/?$/.test(url.pathname);
    if (url.protocol !== "https:" || (!instagram && !facebook)) return;
    button.hidden = false;
    button.addEventListener("click", async function () {
      button.disabled = true;
      status.textContent = "Loading the preview…";
      preview.hidden = false;
      preview.replaceChildren();
      try {
        if (instagram) {
          var blockquote = document.createElement("blockquote");
          blockquote.className = "instagram-media";
          blockquote.dataset.instgrmPermalink = url.href;
          blockquote.dataset.instgrmVersion = "14";
          var fallback = document.createElement("a");
          fallback.href = url.href;
          fallback.target = "_blank";
          fallback.rel = "noopener noreferrer";
          fallback.textContent = "View this reel on Instagram";
          blockquote.appendChild(fallback);
          preview.appendChild(blockquote);
          await loadInstagram();
          window.instgrm.Embeds.process();
        } else {
          var frame = document.createElement("iframe");
          frame.src = "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(url.href) + "&show_text=false&width=500";
          frame.title = "Yarra River Dragons video on Facebook";
          frame.allow = "encrypted-media; picture-in-picture; fullscreen";
          frame.allowFullscreen = true;
          frame.dataset.facebookVideo = "";
          preview.appendChild(frame);
        }
        button.hidden = true;
        status.textContent = "If the preview does not appear, use the link above to open the post.";
        if (window.umami && typeof window.umami.track === "function") {
          window.umami.track("social_preview_loaded", { provider: post.dataset.provider });
        }
      } catch (error) {
        status.textContent = "The preview could not load. Try again or open the post using the link above.";
        button.disabled = false;
        preview.hidden = true;
      }
    });
  });
})();
