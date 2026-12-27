// The site's texts as HTML for pages that work without JavaScript (engine/scripts/texts.py): the same library and the same
// heading ids as on the site. Reads {"name": "markdown"} on stdin, writes {"name": "html"}.
const path = require("path");
const { marked } = require(path.join(__dirname, "../assets/vendor/marked.min.js"));
const slugify = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-"); // as in site/core.js
const plain = (html) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const out = {};
for (const [name, md] of Object.entries(JSON.parse(require("fs").readFileSync(0, "utf8")))) {
  out[name] = marked.parse(md).replace(/<(h[1-4])>([\s\S]*?)<\/\1>/g, (all, h, text) => `<${h} id="${slugify(plain(text)).replace(/"/g, "")}">${text}</${h}>`)
    .replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, "</table></div>");
}
process.stdout.write(JSON.stringify(out));
