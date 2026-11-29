$(function () {

  /* ---------- Data ---------- */

  // Campus data lives in buildings.js (CAMPUS)
  const BUILDINGS = CAMPUS.buildings;
  const MAX_STOPS = 4;
  let activeType = "all";
  let lastRouteText = "";
  const RECENT_KEY = "campusRecentRoutes";
  const FAV_KEY = "campusFavourites";

  validateCampus();

  /* ---------- Graph and shortest path (Dijkstra) ---------- */

  const graph = {};
  Object.keys(BUILDINGS).forEach(function (id) { graph[id] = []; });

  CAMPUS.edges.forEach(function (e) {
    if (!graph[e.from] || !graph[e.to]) return; // skip walkways with unknown buildings
    graph[e.from].push({ to: e.to, m: e.metres, stairs: e.stairs });
    graph[e.to].push({ to: e.from, m: e.metres, stairs: e.stairs });
  });

  function shortestPath(from, to, avoidStairs) {
    const dist = {};
    const prev = {};
    const unvisited = new Set(Object.keys(BUILDINGS));

    Object.keys(BUILDINGS).forEach(function (id) { dist[id] = Infinity; });
    dist[from] = 0;

    while (unvisited.size > 0) {
      let current = null;
      unvisited.forEach(function (id) {
        if (current === null || dist[id] < dist[current]) current = id;
      });

      if (dist[current] === Infinity) break;
      unvisited.delete(current);
      if (current === to) break;

      graph[current].forEach(function (edge) {
        if (avoidStairs && edge.stairs) return;
        const candidate = dist[current] + edge.m;
        if (candidate < dist[edge.to]) {
          dist[edge.to] = candidate;
          prev[edge.to] = current;
        }
      });
    }

    if (dist[to] === Infinity) return null;

    const ids = [to];
    let node = to;
    while (node !== from) {
      node = prev[node];
      ids.unshift(node);
    }

    const steps = [];
    for (let i = 0; i < ids.length - 1; i++) {
      const a = ids[i];
      const b = ids[i + 1];
      const edge = graph[a].find(function (x) { return x.to === b; });
      steps.push({ from: a, to: b, m: edge.m, stairs: edge.stairs });
    }

    return { ids: ids, steps: steps, total: dist[to] };
  }

  // Route through several places in order by joining the shortest legs
  function planRoute(places, avoidStairs) {
    let ids = [places[0]];
    let steps = [];
    let total = 0;

    for (let i = 0; i < places.length - 1; i++) {
      if (places[i] === places[i + 1]) continue;
      const leg = shortestPath(places[i], places[i + 1], avoidStairs);
      if (!leg) return null;
      ids = ids.concat(leg.ids.slice(1));
      steps = steps.concat(leg.steps);
      total += leg.total;
    }

    return { ids: ids, steps: steps, total: total };
  }

  /* ---------- Helpers ---------- */

  function validateCampus() {
    CAMPUS.edges.forEach(function (e) {
      if (!BUILDINGS[e.from] || !BUILDINGS[e.to]) {
        console.warn("Walkway uses an unknown building:", e);
      }
    });
    Object.keys(BUILDINGS).forEach(function (id) {
      if (!BUILDINGS[id].position) console.warn("Building has no position:", id);
    });
  }

  function store(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* storage unavailable */ }
  }

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (err) { return fallback; }
  }

  function arrivalTime(minutes) {
    const t = new Date(Date.now() + minutes * 60000);
    return pad(t.getHours()) + ":" + pad(t.getMinutes());
  }

  function isSaved(id) { return load(FAV_KEY, []).indexOf(id) !== -1; }

  function toggleFavourite(id) {
    let favs = load(FAV_KEY, []);
    favs = favs.indexOf(id) === -1 ? favs.concat([id]) : favs.filter(function (f) { return f !== id; });
    store(FAV_KEY, favs);
    renderFavourites();
    renderDetails(id);
  }

  function renderFavourites() {
    const $f = $("#favs").empty();
    load(FAV_KEY, []).forEach(function (id) {
      if (!BUILDINGS[id]) return;
      $f.append($("<button type='button' class='chip fav-chip'></button>").attr("data-id", id).text("★ " + BUILDINGS[id].name));
    });
  }

  function renderRecent() {
    const $r = $("#recent").empty();
    const list = load(RECENT_KEY, []);
    if (list.length === 0) {
      $r.append("<li class='muted'>No routes yet</li>");
      return;
    }
    list.forEach(function (r, i) {
      const names = r.places.map(function (id) { return BUILDINGS[id] ? BUILDINGS[id].name : id; });
      $r.append($("<li></li>").append(
        $("<button type='button' class='ghost small recent-item'></button>").attr("data-idx", i).text(names.join(" > "))
      ));
    });
  }

  function saveRecent(places, avoid) {
    const list = load(RECENT_KEY, []).filter(function (r) {
      return r.places.join() !== places.join() || r.avoid !== avoid;
    });
    list.unshift({ places: places, avoid: avoid });
    store(RECENT_KEY, list.slice(0, 5));
    renderRecent();
  }

  function updateUrl(places, avoid) {
    const mid = places.slice(1, -1);
    const query = "?from=" + places[0] + "&to=" + places[places.length - 1] +
      (mid.length ? "&stops=" + mid.join(",") : "") + (avoid ? "&avoid=1" : "");
    try { history.replaceState(null, "", query); } catch (err) { /* some file:// setups block this */ }
  }

  function restoreRoute(places, avoid) {
    $("#from").val(places[0]);
    $("#to").val(places[places.length - 1]);
    $("#avoid-stairs").prop("checked", !!avoid);
    $("#stops").empty();
    places.slice(1, -1).forEach(function (id) {
      $("#stops").append(
        $("<div class='stop-row'></div>")
          .append(makeBuildingSelect(id))
          .append("<button type='button' class='ghost remove-stop' aria-label='Remove stop'>Remove</button>")
      );
    });
    $("#add-stop").prop("disabled", $(".stop-select").length >= MAX_STOPS);
    renderDetails(places[places.length - 1]);
    showResult();
  }

  function loadFromUrl() {
    const p = new URLSearchParams(window.location.search);
    const from = p.get("from");
    const to = p.get("to");
    if (!from || !to || !BUILDINGS[from] || !BUILDINGS[to]) return;
    const stops = (p.get("stops") || "").split(",").filter(function (s) { return BUILDINGS[s]; }).slice(0, MAX_STOPS);
    restoreRoute([from].concat(stops, [to]), p.get("avoid") === "1");
  }

  function compareText(places) {
    const normal = planRoute(places, false);
    const stepFree = planRoute(places, true);
    if (!normal) return "";
    if (!stepFree) return "Step-free route: not available between these places.";
    if (Math.round(normal.total) === Math.round(stepFree.total)) return "The shortest route is already step-free.";
    return "Shortest: " + Math.round(normal.total) + " m. Step-free: " + Math.round(stepFree.total) + " m.";
  }

  function updateStatusDots() {
    const hour = new Date().getHours();
    $("circle.dot").each(function () {
      const b = BUILDINGS[$(this).attr("data-dot")];
      $(this).attr("class", "dot " + (isOpen(b, hour) ? "open" : "closed"));
    });
  }

  function drawWalker(ids) {
    $("#walker").remove();
    const pts = ids.map(function (id) {
      return BUILDINGS[id].position.x + " " + BUILDINGS[id].position.y;
    });
    const seconds = Math.max(4, ids.length * 2);
    $("#map")[0].insertAdjacentHTML("beforeend",
      '<circle id="walker" class="walker" r="8"><animateMotion dur="' + seconds +
      's" repeatCount="indefinite" path="M' + pts.join(" L") + '"/></circle>');
  }

  function isOpen(building, hour) {
    return hour >= building.hours.open && hour < building.hours.close;
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function formatHours(h) {
    if (h.open === 0 && h.close === 24) return "Open 24 hours";
    return pad(h.open) + ":00 to " + pad(h.close) + ":00";
  }

  function yesNo(value) { return value ? "Yes" : "No"; }

  function currentSpeed() {
    return Number($("#speed").val()) || 80;
  }

  function clearRoute() {
    $("#route-line").attr("points", "");
    $(".path").removeClass("on-route");
    $(".node").removeClass("start end");
  }

  function makeBuildingSelect(selectedId) {
    const $select = $("<select class='stop-select'></select>");
    Object.keys(BUILDINGS).forEach(function (id) {
      $select.append($("<option></option>").val(id).text(BUILDINGS[id].name));
    });
    return $select.val(selectedId);
  }

  function getStops() {
    return $(".stop-select").map(function () { return $(this).val(); }).get();
  }

  /* ---------- Rendering ---------- */

  function renderMap() {
    let svg = "";

    CAMPUS.edges.forEach(function (e) {
      if (!BUILDINGS[e.from] || !BUILDINGS[e.to]) return;
      const a = BUILDINGS[e.from].position;
      const b = BUILDINGS[e.to].position;
      const stairsClass = e.stairs ? " stairs" : "";
      svg += '<line class="path' + stairsClass + '" data-a="' + e.from + '" data-b="' + e.to +
             '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>';
    });

    svg += '<polyline id="route-line" class="route-line" points=""/>';

    Object.keys(BUILDINGS).forEach(function (id) {
      const b = BUILDINGS[id];
      svg += '<g class="node" data-id="' + id + '" tabindex="0" role="button" aria-label="Set ' +
             b.name + ' as destination">' +
             '<circle cx="' + b.position.x + '" cy="' + b.position.y + '" r="9"/>' +
             '<circle class="dot" data-dot="' + id + '" cx="' + (b.position.x - 12) + '" cy="' + (b.position.y - 12) + '" r="4"/>' +
             '<text x="' + (b.position.x + 14) + '" y="' + (b.position.y + 5) + '">' + b.name + '</text>' +
             '</g>';
    });

    $("#map").html(svg);
    updateStatusDots();
  }

  function renderTypeFilters() {
    const types = [];
    Object.keys(BUILDINGS).forEach(function (id) {
      if (types.indexOf(BUILDINGS[id].type) === -1) types.push(BUILDINGS[id].type);
    });

    const $chips = $("#type-filters").empty();
    ["all"].concat(types).forEach(function (t) {
      $chips.append(
        $("<button type='button' class='chip'></button>")
          .attr("data-type", t)
          .toggleClass("active", t === activeType)
          .text(t === "all" ? "All" : t)
      );
    });
  }

  function applyTypeFilter() {
    $(".node").each(function () {
      const b = BUILDINGS[$(this).attr("data-id")];
      $(this).toggleClass("dim", activeType !== "all" && b.type !== activeType);
    });
    $(".chip").each(function () {
      $(this).toggleClass("active", $(this).attr("data-type") === activeType);
    });
  }

  function renderDirectory(filter) {
    const query = (filter || "").trim().toLowerCase();
    const hour = new Date().getHours();
    const $list = $("#directory").empty();

    Object.keys(BUILDINGS).forEach(function (id) {
      const b = BUILDINGS[id];
      const matchesText = b.name.toLowerCase().indexOf(query) !== -1 ||
                          b.type.toLowerCase().indexOf(query) !== -1;
      const matchesType = activeType === "all" || b.type === activeType;
      const matchesAccess = !$("#step-only").is(":checked") || b.accessibility.stepFree;
      if (!matchesText || !matchesType || !matchesAccess) return;

      const open = isOpen(b, hour);

      const $button = $("<button type='button' class='dir-item'></button>")
        .attr("data-id", id)
        .append($("<span class='dir-name'></span>").text(b.name))
        .append($("<span class='dir-meta'></span>").text(b.type + ", " + b.description))
        .append($("<span class='pill'></span>").toggleClass("pill-open", open).text(open ? "Open" : "Closed"));

      $list.append($("<li></li>").append($button));
    });
  }

  function renderDetails(id) {
    const b = BUILDINGS[id];
    const $d = $("#details").empty();
    if (!b) return;

    const open = isOpen(b, new Date().getHours());

    $d.append($("<h2></h2>").text(b.name));
    $d.append($("<p class='muted'></p>").text(b.type + ". " + b.description));
    $d.append(
      $("<p class='hours'></p>")
        .append($("<span class='pill'></span>").toggleClass("pill-open", open).text(open ? "Open now" : "Closed now"))
        .append($("<span></span>").text(" " + formatHours(b.hours)))
    );

    $d.append($("<button type='button' class='ghost small fav-toggle'></button>").attr("data-id", id)
      .text(isSaved(id) ? "★ Saved" : "☆ Save to favourites"));

    $d.append("<h3>Facilities</h3>");
    const $facilities = $("<ul class='bullets'></ul>");
    b.facilities.forEach(function (f) { $facilities.append($("<li></li>").text(f)); });
    $d.append($facilities);

    if (b.floors.length > 0) {
      $d.append("<h3>Floors and rooms</h3>");
      b.floors.forEach(function (floor) {
        $d.append($("<p class='floor'></p>").text(floor.label));
        const $rooms = $("<ul class='bullets'></ul>");
        floor.rooms.forEach(function (r) {
          $rooms.append($("<li></li>").text(r.code + " - " + r.name));
        });
        $d.append($rooms);
      });
    }

    $d.append("<h3>Accessibility</h3>");
    const a = b.accessibility;
    $d.append(
      $("<ul class='bullets'></ul>")
        .append($("<li></li>").text("Step-free access: " + yesNo(a.stepFree)))
        .append($("<li></li>").text("Lift: " + yesNo(a.lift)))
        .append($("<li></li>").text("Accessible toilet: " + yesNo(a.accessibleToilet)))
    );
  }

  function drawRoute(route, from, to) {
    clearRoute();

    const points = route.ids.map(function (id) {
      const p = BUILDINGS[id].position;
      return p.x + "," + p.y;
    }).join(" ");

    const $line = $("#route-line").attr("points", points);
    $line.css("animation", "none");
    $line[0].getBoundingClientRect();
    $line.css("animation", "");

    route.steps.forEach(function (s) {
      $(".path[data-a='" + s.from + "'][data-b='" + s.to + "'], .path[data-a='" + s.to + "'][data-b='" + s.from + "']")
        .addClass("on-route");
    });

    $(".node[data-id='" + from + "']").addClass("start");
    $(".node[data-id='" + to + "']").addClass("end");
  }

  function showResult() {
    const avoidStairs = $("#avoid-stairs").is(":checked");
    const places = [$("#from").val()].concat(getStops(), [$("#to").val()]);
    const $result = $("#result").empty();
    const speed = currentSpeed();

    const route = planRoute(places, avoidStairs);

    if (!route) {
      clearRoute();
      lastRouteText = "";
      $result.append($("<p class='error'></p>").text(
        "No step-free route exists between these places. Turn off “Avoid stairs” to see the full route."
      ));
      return;
    }

    if (route.steps.length === 0) {
      clearRoute();
      lastRouteText = "";
      $result.append("<h2>You are already there</h2>")
             .append("<p class='muted'>Choose a different destination.</p>");
      return;
    }

    const from = places[0];
    const to = places[places.length - 1];
    const minutes = Math.max(1, Math.round(route.total / speed));
    const names = places.map(function (id) { return BUILDINGS[id].name; });

    $result.append($("<h2></h2>").text(names.join(" to ")));
    $result.append($("<p class='summary'></p>").text(
      Math.round(route.total) + " m, about " + minutes + " min walk at " + speed + " m/min. Arrive by " + arrivalTime(minutes)
    ));

    const $steps = $("<ol class='steps'></ol>");
    const textLines = [];
    route.steps.forEach(function (s) {
      const text = "Walk to " + BUILDINGS[s.to].name + ", " + s.m + " m" + (s.stairs ? " (uses stairs)" : "");
      $steps.append($("<li></li>").text(text));
      textLines.push(text);
    });
    $result.append($steps);
    $result.append($("<p class='compare muted'></p>").text(compareText(places)));
    saveRecent(places, avoidStairs);
    updateUrl(places, avoidStairs);
    drawWalker(route.ids);

    $result.append(
      $("<div class='actions'></div>")
        .append("<button type='button' class='ghost copy-route'>Copy directions</button>")
        .append("<button type='button' class='ghost print-route'>Print</button>")
    );

    lastRouteText = names.join(" to ") + "\n" +
      Math.round(route.total) + " m, about " + minutes + " min walk\n" +
      textLines.map(function (t, i) { return (i + 1) + ". " + t; }).join("\n");

    drawRoute(route, from, to);
  }

  /* ---------- Selection and stops ---------- */

  // Set a building as the destination, show its details, and route to it
  function selectBuilding(id) {
    $("#to").val(id);
    renderDetails(id);
    showResult();
  }

  function addStop() {
    if ($(".stop-select").length >= MAX_STOPS) return;

    const $row = $("<div class='stop-row'></div>")
      .append(makeBuildingSelect("canteen"))
      .append("<button type='button' class='ghost remove-stop' aria-label='Remove stop'>Remove</button>");

    $("#stops").append($row);
    $("#add-stop").prop("disabled", $(".stop-select").length >= MAX_STOPS);
  }

  /* ---------- Setup ---------- */

  Object.keys(BUILDINGS).forEach(function (id) {
    $("#from").append($("<option></option>").val(id).text(BUILDINGS[id].name));
    $("#to").append($("<option></option>").val(id).text(BUILDINGS[id].name));
  });
  $("#from").val("gate");
  $("#to").val("lib");

  // Live clock: date plus time with seconds, updated every second
  function updateClock() {
    const now = new Date();
    const date = now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
    const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    $("#clock").text(date + "  " + time);
  }

  // Refresh open/closed status and lists every minute
  function tick() {
    updateStatusDots();
    renderDirectory($("#search").val());
    applyTypeFilter();
    renderDetails($("#to").val());
  }

  /* ---------- Events ---------- */

  $("#route-form").on("submit", function (e) {
    e.preventDefault();
    showResult();
  });

  $("#avoid-stairs").on("change", showResult);

  $("#to").on("change", function () {
    renderDetails($(this).val());
  });

  $("#speed").on("input", function () {
    $("#speed-label").text($(this).val() + " m/min");
    showResult();
  });

  $("#swap").on("click", function () {
    const from = $("#from").val();
    $("#from").val($("#to").val());
    $("#to").val(from);
    renderDetails($("#to").val());
    showResult();
  });

  $("#add-stop").on("click", addStop);

  $("#stops").on("click", ".remove-stop", function () {
    $(this).closest(".stop-row").remove();
    $("#add-stop").prop("disabled", false);
    showResult();
  });

  $("#stops").on("change", ".stop-select", showResult);

  $("#result").on("click", ".copy-route", function () {
    const $button = $(this);
    if (!lastRouteText || !navigator.clipboard) return;
    navigator.clipboard.writeText(lastRouteText).then(function () {
      $button.text("Copied");
      setTimeout(function () { $button.text("Copy directions"); }, 1500);
    });
  });

  $("#result").on("click", ".print-route", function () {
    window.print();
  });

  $("#type-filters").on("click", ".chip", function () {
    activeType = $(this).attr("data-type");
    applyTypeFilter();
    renderDirectory($("#search").val());
  });

  $("#map").on("click keydown", ".node", function (e) {
    if (e.type === "keydown" && e.key !== "Enter") return;
    selectBuilding($(this).attr("data-id"));
  });

  $("#directory").on("click", ".dir-item", function () {
    selectBuilding($(this).attr("data-id"));
  });

  $("#search").on("input", function () {
    renderDirectory(this.value);
  });

  $("#recent").on("click", ".recent-item", function () {
    const r = load(RECENT_KEY, [])[$(this).attr("data-idx")];
    if (r) restoreRoute(r.places, r.avoid);
  });

  $("#favs").on("click", ".fav-chip", function () {
    selectBuilding($(this).attr("data-id"));
  });

  $("#details").on("click", ".fav-toggle", function () {
    toggleFavourite($(this).attr("data-id"));
  });

  $("#step-only").on("change", function () {
    renderDirectory($("#search").val());
    applyTypeFilter();
  });

  $("#theme").on("click", function () {
    const dark = $("body").toggleClass("dark").hasClass("dark");
    $(this).text(dark ? "Light mode" : "Dark mode");
    store("campusTheme", dark ? "dark" : "light");
  });

  $(document).on("keydown", function (e) {
    const typing = $(e.target).is("input, select, textarea");
    if (e.key === "/" && !typing) {
      e.preventDefault();
      $("#search").trigger("focus");
    }
    if (e.key === "Escape") {
      clearRoute();
      lastRouteText = "";
      $("#result").html("<p class='muted'>Route cleared. Pick a start and destination to begin.</p>");
      $("#search").val("");
      renderDirectory("");
    }
  });

  /* ---------- Start ---------- */

  renderMap();
  renderTypeFilters();
  renderFavourites();
  renderRecent();
  if (load("campusTheme", "light") === "dark") {
    $("body").addClass("dark");
    $("#theme").text("Light mode");
  }
  loadFromUrl();
  updateClock();
  setInterval(updateClock, 1000);
  tick();
  setInterval(tick, 60000);
  showResult();

});
