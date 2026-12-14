(function () {
  var firedDepths = new Set();
  var engaged = false;

  function track(name, data) {
    if (window.umami && typeof window.umami.track === "function") {
      window.umami.track(name, data || {});
    }
  }

  function sourceFor(element) {
    if (element.closest("[data-chatbot]")) return "chat";
    if (element.closest(".hero")) return "hero";
    if (element.closest(".mobile-join-cta")) return "mobile_sticky";
    if (element.closest(".footer")) return "footer";
    if (element.closest(".gallery-panel")) return "gallery";
    if (element.closest("#member-actions")) return "member_actions";
    return location.pathname;
  }

  setTimeout(function () {
    engaged = true;
    track("page_engaged", { seconds: 15, path: location.pathname });
  }, 15000);

  function checkDepth() {
    var scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollable <= 0) return;
    var depth = Math.round((window.scrollY / scrollable) * 100);
    [25, 50, 75, 90].forEach(function (threshold) {
      if (depth >= threshold && !firedDepths.has(threshold)) {
        firedDepths.add(threshold);
        track("scroll_depth_reached", { depth: threshold, path: location.pathname });
      }
    });
  }

  var ticking = false;
  window.addEventListener("scroll", function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      checkDepth();
      ticking = false;
    });
  }, { passive: true });

  document.addEventListener("click", function (event) {
    var link = event.target.closest("a[href]");
    if (!link) return;

    var href = link.href || "";
    var destination;
    try { destination = new URL(href); } catch (_) { return; }
    var source = sourceFor(link);

    if (destination.hostname === "revolutionise.com.au" && destination.pathname.startsWith("/yarrariver/registration")) {
      var isMembership = link.dataset.registrationKind === "membership";
      track(isMembership ? "membership_registration_clicked" : "dragon_pass_clicked", { source: source });
      return;
    }

    if (destination.origin === location.origin && destination.pathname === "/membership/") {
      track("membership_guide_clicked", { source: source });
      return;
    }

    if (destination.origin === location.origin && destination.pathname === "/join/") {
      track("join_info_clicked", { source: source });
      return;
    }

    if (destination.hostname === "yrd.teamapp.com" && destination.pathname === "/events_subscriptions/help") {
      track("calendar_subscription_help_clicked", { source: source });
      return;
    }

    if (["instagram.com", "www.instagram.com"].includes(destination.hostname)) {
      track("instagram_clicked", { source: source });
      return;
    }

    if (["facebook.com", "www.facebook.com"].includes(destination.hostname)) {
      track(destination.pathname.startsWith("/share/") || destination.pathname.startsWith("/groups/") ? "facebook_group_clicked" : "facebook_page_clicked", { source: source });
      return;
    }

    if (["dragonboatvictoria.com.au", "www.dragonboatvictoria.com.au"].includes(destination.hostname)) {
      track("dbv_clicked", { source: source, destination: /^\/events\/\d+/.test(destination.pathname) ? "event" : "calendar_or_home" });
      return;
    }

    if (destination.hostname === "yrd.teamapp.com") {
      track("teamapp_clicked", { source: source });
      return;
    }

    if (href.startsWith("mailto:")) {
      track("contact_clicked", { source: source });
    }
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden" && engaged) {
      var maxDepth = firedDepths.size ? Math.max.apply(null, Array.from(firedDepths)) : 0;
      track("page_left", { path: location.pathname, max_scroll: maxDepth });
    }
  });
})();
