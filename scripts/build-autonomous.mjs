import { readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";

const root = resolve(import.meta.dirname, "..");
const definitions = new Map();

function moduleId(path) {
  return relative(root, path).split(sep).join("/");
}

function defineModule(path) {
  const id = moduleId(path);
  if (definitions.has(id)) {
    return;
  }
  definitions.set(id, "");
  let source = readFileSync(path, "utf8");
  const exported = [];
  source = source.replace(/import\s*\{([\s\S]*?)\}\s*from\s*["'](.+?)["'];?/g, (match, names, specifier) => {
    const dependency = resolve(dirname(path), specifier);
    defineModule(dependency);
    return `const {${names}} = require(${JSON.stringify(moduleId(dependency))});`;
  });
  source = source.replace(/export\s+(async\s+function|function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g, (match, kind, name) => {
    exported.push(name);
    return `${kind} ${name}`;
  });
  if (/^\s*(?:import|export)\s/m.test(source)) {
    throw new Error(`Import ou export non pris en charge dans ${id}.`);
  }
  const assignments = exported.map(name => `exports.${name} = ${name};`).join("\n");
  definitions.set(id, `__modules[${JSON.stringify(id)}] = function(exports, require) {\n${source}\n${assignments}\n};`);
}

const entry = resolve(root, "js/app.js");
defineModule(entry);

const config = JSON.parse(readFileSync(resolve(root, "config.json"), "utf8"));
config.autonomous = true;
config.microsoftClientId = "";
config.redirectUri = "";

const bundle = `(() => {\n"use strict";\nconst __modules = Object.create(null);\nconst __cache = Object.create(null);\nfunction __require(id) {\n  if (__cache[id]) return __cache[id];\n  if (!__modules[id]) throw new Error("Module introuvable : " + id);\n  const exports = {};\n  __cache[id] = exports;\n  __modules[id](exports, __require);\n  return exports;\n}\n${[...definitions.values()].join("\n")}\nglobalThis.I_E_CONFIG = ${JSON.stringify(config)};\n__require(${JSON.stringify(moduleId(entry))});\n})();`.replace(/<\/script/gi, "<\\/script");

const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
let html = readFileSync(resolve(root, "index.html"), "utf8");
html = html.replace(/<meta http-equiv="Content-Security-Policy" content="[^"]+">/, `<meta http-equiv="Content-Security-Policy" content="${csp}">`);
html = html.replace(/<link rel="stylesheet" href="styles\.css">/, `<style>\n${readFileSync(resolve(root, "styles.css"), "utf8")}\n</style>`);
html = html.replace(/<script type="module" src="js\/app\.js"><\/script>/, `<script>\n${bundle}\n</script>`);

const output = resolve(root, "i-e-autonome.html");
writeFileSync(output, html);
console.log(`Fichier autonome généré : ${moduleId(output)} (${Buffer.byteLength(html)} octets).`);
