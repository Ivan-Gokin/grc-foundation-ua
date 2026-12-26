/* The reader's light or dark theme, set before the stylesheets paint (no flash of the other theme). A file of its own,
 * not an inline <script>: the Content-Security-Policy runs scripts from the site's own files only (SECURITY.md). */
try { var t = localStorage.getItem("grc-theme"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) {}
