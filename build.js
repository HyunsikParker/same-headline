// Produce a standalone lesson. No package installation, network or build timestamp.
"use strict";
const fs = require("node:fs");
const path = require("node:path");

function build() {
  const source = name => fs.readFileSync(path.join(__dirname, "site", name), "utf8");
  const inline = (text, name) => {
    if (text.includes("</" + name + ">")) throw new Error("Unsafe closing tag.");
    return "<" + name + ">\n" + text + "</" + name + ">";
  };
  let html = source("index.html")
    .replace('<html lang="en">', '<html lang="en" data-standalone>')
    .replace('<link rel="stylesheet" href="style.css">',
    () => inline(source("style.css"), "style"));
  for (const file of ["model.js", "app.js"]) {
    html = html.replace('<script src="' + file + '"></script>',
      () => inline(source(file), "script"));
  }
  if (/<script\b[^>]*\bsrc=|rel="stylesheet"/.test(html)) throw new Error("Missing source.");
  return html;
}
module.exports = build;
if (require.main === module) {
  fs.mkdirSync(path.join(__dirname, "docs"), { recursive:true });
  fs.writeFileSync(path.join(__dirname, "docs/index.html"), build());
}
