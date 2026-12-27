/* The reader's light or dark theme, set before the stylesheets paint (no flash of the other theme). A file of its own,
 * not an inline <script>: the Content-Security-Policy runs scripts from the site's own files only (SECURITY.md). */
try { var t = localStorage.getItem("grc-theme"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) {}
/* Opened from disk, the site's modules do not load at all: say what to do instead of «Loading» for ever. */
if (location.protocol === "file:") document.addEventListener("DOMContentLoaded", function () {
  var el = document.getElementById("app"), msg = function (l) { return window.GRC_I18N[l].loadError.replace("{0}", "file://"); };
  if (el && window.GRC_I18N) { el.textContent = msg("uk") + " / " + msg("en"); el.className = "notice"; }
});
