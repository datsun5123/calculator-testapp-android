"use strict";

var tabs = document.querySelectorAll(".tab");
var panels = document.querySelectorAll(".panel");
Array.prototype.forEach.call(tabs, function (t) {
t.addEventListener("click", function () {
Array.prototype.forEach.call(tabs, function (x) {
x.classList.toggle("active", x === t);
});
Array.prototype.forEach.call(panels, function (p) {
p.classList.toggle("active", p.id === t.dataset.tab + "-panel");
});
});
});

var useDegrees = false;

function trig(x, fn) {
return fn(useDegrees ? x * Math.PI / 180 : x);
}
function invTrig(x, fn) {
var r = fn(x);
return useDegrees ? r * 180 / Math.PI : r;
}

var FUNCS = {
sin: function (x) { return trig(x, Math.sin); },
cos: function (x) { return trig(x, Math.cos); },
tan: function (x) { return trig(x, Math.tan); },
asin: function (x) { return invTrig(x, Math.asin); },
acos: function (x) { return invTrig(x, Math.acos); },
atan: function (x) { return invTrig(x, Math.atan); },
sinh: function (x) { return Math.sinh(x); },
cosh: function (x) { return Math.cosh(x); },
tanh: function (x) { return Math.tanh(x); },
sqrt: function (x) {
if (x < 0) throw new Error("sqrt of negative");
return Math.sqrt(x);
},
log: function (x) {
if (x <= 0) throw new Error("log needs positive");
return Math.log10(x);
},
ln: function (x) {
if (x <= 0) throw new Error("ln needs positive");
return Math.log(x);
},
abs: function (x) { return Math.abs(x); },
exp: function (x) { return Math.exp(x); },
floor: function (x) { return Math.floor(x); },
ceil: function (x) { return Math.ceil(x); },
round: function (x) { return Math.round(x); }
};

function tokenize(expr) {
var tokens = [];
var i = 0;
var s = expr.replace(/\s+/g, "");
while (i < s.length) {
var c = s[i];
if (/[0-9.]/.test(c)) {
var num = "";
var dot = false;
while (i < s.length && /[0-9.]/.test(s[i])) {
if (s[i] === ".") {
if (dot) throw new Error("Malformed number");
dot = true;
}
num += s[i];
i++;
}
var v = parseFloat(num);
if (!isFinite(v)) throw new Error("Malformed number");
tokens.push({ type: "num", value: v });
} else if (/[a-zA-Z_]/.test(c)) {
var id = "";
while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
id += s[i];
i++;
}
tokens.push({ type: "ident", value: id });
} else if ("+-*/^()%!".indexOf(c) !== -1) {
tokens.push({ type: "op", value: c });
i++;
} else {
throw new Error("Bad character: " + c);
}
}
return tokens;
}

function evaluate(expr, scope) {
scope = scope || {};
var tokens = tokenize(expr);
var pos = 0;

function peek() { return tokens[pos]; }
function next() { return tokens[pos++]; }

function parseExpression() {
var node = parseTerm();
while (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
(function () {
var op = next().value;
var right = parseTerm();
var left = node;
node = function () { return op === "+" ? left() + right() : left() - right(); };
})();
}
return node;
}

function parseTerm() {
var node = parseFactor();
while (peek() && peek().type === "op" && (peek().value === "*" || peek().value === "/")) {
(function () {
var op = next().value;
var right = parseFactor();
var left = node;
node = function () { return op === "*" ? left() * right() : left() / right(); };
})();
}
return node;
}

function parseFactor() {
var node = parseUnary();
if (peek() && peek().type === "op" && peek().value === "^") {
next();
var right = parseFactor();
var left = node;
node = function () { return Math.pow(left(), right()); };
}
if (peek() && peek().type === "op" && peek().value === "!") {
next();
var base = node;
node = function () {
var n = base();
if (n < 0 || n !== Math.floor(n)) throw new Error("factorial needs non-negative integer");
var r = 1;
for (var k = 2; k <= n; k++) r *= k;
return r;
};
}
if (peek() && peek().type === "op" && peek().value === "%") {
next();
var pre = node;
node = function () { return pre() / 100; };
}
return node;
}

function parseUnary() {
if (peek() && peek().type === "op" && (peek().value === "-" || peek().value === "+")) {
var op = next().value;
var operand = parseUnary();
if (op === "-") return function () { return -operand(); };
return operand;
}
return parsePrimary();
}

function parsePrimary() {
var tok = peek();
if (!tok) throw new Error("Unexpected end of expression");
if (tok.type === "num") {
next();
var numVal = tok.value;
return function () { return numVal; };
}
if (tok.type === "op" && tok.value === "(") {
next();
var inner = parseExpression();
if (!peek() || peek().value !== ")") throw new Error("Missing )");
next();
return inner;
}
if (tok.type === "ident") {
next();
var name = tok.value;
if (peek() && peek().type === "op" && peek().value === "(") {
next();
var arg = parseExpression();
if (!peek() || peek().value !== ")") throw new Error("Missing )");
next();
var fn = FUNCS[name];
if (!fn) throw new Error("Unknown function: " + name);
return function () { return fn(arg()); };
}
if (name === "pi") return function () { return Math.PI; };
if (name === "e") return function () { return Math.E; };
if (name === "g") return function () { return 9.81; };
if (name === "c") return function () { return 299792458; };
if (name === "G") return function () { return 6.674e-11; };
if (name === "k") return function () { return 8.9875517923e9; };
if (name === "NA") return function () { return 6.02214076e23; };
if (Object.prototype.hasOwnProperty.call(scope, name)) {
var sv = scope[name];
if (typeof sv !== "number" || !isFinite(sv)) throw new Error("Unknown value: " + name);
return function () { return sv; };
}
throw new Error("Unknown name: " + name);
}
throw new Error("Unexpected token: " + tok.value);
}

var resultNode = parseExpression();
if (pos < tokens.length) throw new Error("Unexpected trailing input");
return resultNode();
}

var exprInput = document.getElementById("expr");
var resultEl = document.getElementById("result");
var lastAns = 0;

function fmt(n) {
if (!isFinite(n)) return "-";
var r = Math.round(n * 1e10) / 1e10;
return String(r);
}

function updateResult() {
var raw = exprInput.value.trim();
if (!raw) {
resultEl.textContent = "0";
resultEl.classList.remove("error");
return;
}
try {
var v = evaluate(raw, { ans: lastAns });
resultEl.textContent = fmt(v);
resultEl.classList.remove("error");
} catch (err) {
resultEl.textContent = "...";
resultEl.classList.remove("error");
}
}

function insert(text) {
var el = exprInput;
var start = el.selectionStart != null ? el.selectionStart : el.value.length;
var end = el.selectionEnd != null ? el.selectionEnd : el.value.length;
el.value = el.value.slice(0, start) + text + el.value.slice(end);
var newPos = start + text.length;
el.setSelectionRange(newPos, newPos);
el.focus();
updateResult();
}

var keyButtons = document.querySelectorAll(".key[data-val]");
Array.prototype.forEach.call(keyButtons, function (btn) {
btn.addEventListener("click", function () { insert(btn.dataset.val); });
});

document.getElementById("clear").addEventListener("click", function () {
exprInput.value = "";
exprInput.focus();
updateResult();
});

document.getElementById("backspace").addEventListener("click", function () {
var el = exprInput;
var start = el.selectionStart != null ? el.selectionStart : el.value.length;
var end = el.selectionEnd != null ? el.selectionEnd : el.value.length;
if (start !== end) {
el.value = el.value.slice(0, start) + el.value.slice(end);
el.setSelectionRange(start, start);
} else if (start > 0) {
el.value = el.value.slice(0, start - 1) + el.value.slice(start);
el.setSelectionRange(start - 1, start - 1);
}
el.focus();
updateResult();
});

document.getElementById("equals").addEventListener("click", function () {
var raw = exprInput.value.trim();
if (!raw) return;
try {
var v = evaluate(raw, { ans: lastAns });
lastAns = v;
exprInput.value = fmt(v);
exprInput.focus();
exprInput.setSelectionRange(exprInput.value.length, exprInput.value.length);
resultEl.textContent = fmt(v);
resultEl.classList.remove("error");
} catch (err) {
resultEl.textContent = err.message || "Error";
resultEl.classList.add("error");
}
});

exprInput.addEventListener("input", updateResult);
exprInput.addEventListener("keydown", function (e) {
if (e.key === "Enter") {
document.getElementById("equals").click();
e.preventDefault();
}
});

var degToggle = document.getElementById("deg-toggle");
function syncDeg() {
degToggle.textContent = useDegrees ? "DEG" : "RAD";
degToggle.classList.toggle("deg", useDegrees);
}
degToggle.addEventListener("click", function () {
useDegrees = !useDegrees;
syncDeg();
updateResult();
});
syncDeg();

var FORMULAS = [
{ topic: "Motion", name: "Speed", vars: { v: { label: "Speed", unit: "m/s" }, d: { label: "Distance", unit: "m" }, t: { label: "Time", unit: "s" } },
expr: { v: "d / t", d: "v * t", t: "d / v" },
when: "Use when you know distance and time and want speed.",
example: "A car goes 100 m in 10 s -> v = 10 m/s" },
{ topic: "Motion", name: "Acceleration", vars: { a: { label: "Accel", unit: "m/s^2" }, dv: { label: "delta v", unit: "m/s" }, t: { label: "Time", unit: "s" } },
expr: { a: "dv / t", dv: "a * t", t: "dv / a" },
when: "Use when velocity changes over time.",
example: "0 to 20 m/s in 4 s -> a = 5 m/s^2" },
{ topic: "Motion", name: "Distance (const accel)", vars: { s: { label: "Distance", unit: "m" }, u: { label: "Initial v", unit: "m/s" }, t: { label: "Time", unit: "s" }, a: { label: "Accel", unit: "m/s^2" } },
expr: { s: "u*t + 0.5*a*t^2" },
when: "Use when acceleration is constant and you know start speed and time.",
example: "u=2, a=3, t=4 -> s = 2*4 + 0.5*3*16 = 32 m" },
{ topic: "Motion", name: "Final velocity", vars: { v: { label: "Final v", unit: "m/s" }, u: { label: "Initial v", unit: "m/s" }, a: { label: "Accel", unit: "m/s^2" }, t: { label: "Time", unit: "s" } },
expr: { v: "u + a*t" },
when: "Use when acceleration is constant and you know start speed and time.",
example: "u=0, a=9.81, t=2 -> v = 19.62 m/s" },

{ topic: "Force", name: "Newton 2nd law", vars: { F: { label: "Force", unit: "N" }, m: { label: "Mass", unit: "kg" }, a: { label: "Accel", unit: "m/s^2" } },
expr: { F: "m * a", m: "F / a", a: "F / m" },
when: "Use for the net force on an object, or mass/accel from force.",
example: "m=5 kg, a=2 m/s^2 -> F = 10 N" },
{ topic: "Force", name: "Weight", vars: { W: { label: "Weight", unit: "N" }, m: { label: "Mass", unit: "kg" }, g: { label: "g", unit: "m/s^2" } },
expr: { W: "m * g", m: "W / g", g: "W / m" },
when: "Use for the gravity force on a mass near a planet.",
example: "m=10 kg, g=9.81 -> W = 98.1 N" },
{ topic: "Force", name: "Friction", vars: { f: { label: "Friction", unit: "N" }, mu: { label: "mu", unit: "" }, N: { label: "Normal", unit: "N" } },
expr: { f: "mu * N", mu: "f / N", N: "f / mu" },
when: "Use for sliding friction when you know the normal force.",
example: "mu=0.3, N=50 N -> f = 15 N" },

{ topic: "Energy", name: "Kinetic energy", vars: { KE: { label: "KE", unit: "J" }, m: { label: "Mass", unit: "kg" }, v: { label: "Speed", unit: "m/s" } },
expr: { KE: "0.5 * m * v^2", m: "2*KE / v^2", v: "sqrt(2*KE / m)" },
when: "Use for energy of a moving object.",
example: "m=2 kg, v=3 m/s -> KE = 9 J" },
{ topic: "Energy", name: "Potential energy", vars: { PE: { label: "PE", unit: "J" }, m: { label: "Mass", unit: "kg" }, g: { label: "g", unit: "m/s^2" }, h: { label: "Height", unit: "m" } },
expr: { PE: "m * g * h", m: "PE / (g * h)", h: "PE / (m * g)" },
when: "Use for stored gravity energy from height.",
example: "m=1 kg, g=9.81, h=5 m -> PE = 49.05 J" },
{ topic: "Energy", name: "Work", vars: { W: { label: "Work", unit: "J" }, F: { label: "Force", unit: "N" }, d: { label: "Distance", unit: "m" } },
expr: { W: "F * d", F: "W / d", d: "W / F" },
when: "Use when a force moves an object along a distance.",
example: "F=10 N, d=3 m -> W = 30 J" },
{ topic: "Energy", name: "Power", vars: { P: { label: "Power", unit: "W" }, W: { label: "Work", unit: "J" }, t: { label: "Time", unit: "s" } },
expr: { P: "W / t", W: "P * t", t: "W / P" },
when: "Use when work is done over time.",
example: "W=100 J in t=5 s -> P = 20 W" },

{ topic: "Electricity", name: "Ohm law", vars: { V: { label: "Voltage", unit: "V" }, I: { label: "Current", unit: "A" }, R: { label: "Resistance", unit: "ohm" } },
expr: { V: "I * R", I: "V / R", R: "V / I" },
when: "Use to relate voltage, current and resistance.",
example: "I=2 A, R=3 ohm -> V = 6 V" },
{ topic: "Electricity", name: "Electrical power", vars: { P: { label: "Power", unit: "W" }, V: { label: "Voltage", unit: "V" }, I: { label: "Current", unit: "A" } },
expr: { P: "V * I", V: "P / I", I: "P / V" },
when: "Use for power from voltage and current.",
example: "V=12 V, I=0.5 A -> P = 6 W" },
{ topic: "Electricity", name: "Resistance (power)", vars: { R: { label: "Resistance", unit: "ohm" }, P: { label: "Power", unit: "W" }, I: { label: "Current", unit: "A" } },
expr: { R: "P / I^2", P: "I^2 * R", I: "sqrt(P / R)" },
when: "Use when you know power and current, not voltage.",
example: "P=100 W, I=2 A -> R = 25 ohm" },
{ topic: "Electricity", name: "Charge", vars: { Q: { label: "Charge", unit: "C" }, I: { label: "Current", unit: "A" }, t: { label: "Time", unit: "s" } },
expr: { Q: "I * t", I: "Q / t", t: "Q / I" },
when: "Use for charge moved by a current over time.",
example: "I=2 A for t=3 s -> Q = 6 C" }
];

var listEl = document.getElementById("formula-list");
var titleEl = document.getElementById("formula-title");
var eqEl = document.getElementById("formula-eq");
var formEl = document.getElementById("formula-form");
var resultElP = document.getElementById("formula-result");
var searchEl = document.getElementById("formula-search");

function formulaKeywords(f) {
var parts = [f.name, f.topic, f.when || ""];
Object.keys(f.vars).forEach(function (k) {
parts.push(k, f.vars[k].label || "");
});
Object.keys(f.expr).forEach(function (k) { parts.push(f.expr[k]); });
return parts.join(" ").toLowerCase();
}

function renderList(filter) {
var q = (filter || "").trim().toLowerCase();
listEl.innerHTML = "";
var topics = {};
FORMULAS.forEach(function (f, i) {
if (q && formulaKeywords(f).indexOf(q) === -1) return;
if (!topics[f.topic]) topics[f.topic] = [];
topics[f.topic].push({ f: f, i: i });
});
var any = false;
Object.keys(topics).forEach(function (topic) {
any = true;
var label = document.createElement("div");
label.className = "topic-label";
label.textContent = topic;
listEl.appendChild(label);
topics[topic].forEach(function (item) {
var b = document.createElement("button");
b.className = "formula-item";
b.type = "button";
b.textContent = item.f.name;
b.dataset.idx = item.i;
b.addEventListener("click", function () { selectFormula(item.i); });
listEl.appendChild(b);
});
});
if (!any) {
var empty = document.createElement("div");
empty.className = "formula-empty";
empty.textContent = "No formula matches. Try speed, force, energy, ohm...";
listEl.appendChild(empty);
}
}

renderList("");

if (searchEl) {
searchEl.addEventListener("input", function () { renderList(searchEl.value); });
}

var currentFormula = null;

function selectFormula(idx) {
currentFormula = FORMULAS[idx];
var items = document.querySelectorAll(".formula-item");
Array.prototype.forEach.call(items, function (b) {
b.classList.toggle("active", Number(b.dataset.idx) === idx);
});
titleEl.textContent = currentFormula.name;
resultElP.textContent = "";
resultElP.className = "formula-result";
formEl.innerHTML = "";

var solveTargets = Object.keys(currentFormula.expr);
var varNames = Object.keys(currentFormula.vars);

varNames.forEach(function (sym) {
var v = currentFormula.vars[sym];
var field = document.createElement("div");
field.className = "field";
var lbl = document.createElement("label");
lbl.textContent = sym + (v.unit ? " (" + v.unit + ")" : "");
var inp = document.createElement("input");
inp.type = "text";
inp.inputMode = "decimal";
inp.dataset.sym = sym;
inp.placeholder = v.label;
inp.autocomplete = "off";
field.appendChild(lbl);
field.appendChild(inp);
formEl.appendChild(field);
});

var first = solveTargets[0];
eqEl.textContent = first + " = " + currentFormula.expr[first];

var hintEl = document.getElementById("formula-hint");
if (!hintEl) {
hintEl = document.createElement("div");
hintEl.id = "formula-hint";
hintEl.className = "formula-hint";
eqEl.parentNode.insertBefore(hintEl, eqEl.nextSibling);
}
hintEl.textContent = "";
if (currentFormula.when) {
var w = document.createElement("p");
w.className = "hint-when";
w.textContent = currentFormula.when;
hintEl.appendChild(w);
}
if (currentFormula.example) {
var ex = document.createElement("p");
ex.className = "hint-example";
ex.textContent = currentFormula.example;
hintEl.appendChild(ex);
}

var btnWrap = document.createElement("div");
btnWrap.className = "solve-btns";
solveTargets.forEach(function (sym) {
var b = document.createElement("button");
b.type = "button";
b.className = "solve-btn";
b.textContent = "Solve " + sym;
b.addEventListener("click", function () { solveFor(sym); });
btnWrap.appendChild(b);
});
formEl.appendChild(btnWrap);
}

function readInputs() {
var scope = {};
var inputs = formEl.querySelectorAll("input[data-sym]");
Array.prototype.forEach.call(inputs, function (inp) {
var raw = inp.value.trim();
if (raw !== "") {
var n = Number(raw);
if (!isFinite(n)) throw new Error("Invalid number for " + inp.dataset.sym);
scope[inp.dataset.sym] = n;
}
});
return scope;
}
