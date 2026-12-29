const editor = document.querySelector("#editor");
const fileInput = document.querySelector("#fileInput");
const dropZone = document.querySelector("#dropZone");
const status = document.querySelector("#status");
const actionCount = document.querySelector("#actionCount");
const tagCount = document.querySelector("#tagCount");
const fileSize = document.querySelector("#fileSize");
const actionList = document.querySelector("#actionList");
const warnings = document.querySelector("#warnings");

const actionTags = [
  "task", "file", "service", "registryKey", "registryValue", "appx",
  "systemPackage", "scheduledTask", "run", "powerShell", "cmd",
  "taskKill", "software", "download", "writeStatus", "status"
].map(name => new jsyaml.Type(`!${name}`, {
  kind: "mapping",
  construct(data) {
    return { __tag: `!${name}`, ...(data || {}) };
  }
}));

const schema = jsyaml.DEFAULT_SCHEMA.extend(actionTags);
const example = `title: Example
description: Safe browser-only validation example
actions:
  - !writeStatus
    value: Example loaded
  - !file
    path: C:\\\\Temp\\\\example.txt
`;

let parsedDocument = null;

function bytes(value) {
  return `${new TextEncoder().encode(value).length.toLocaleString()} bytes`;
}

function parseDocument(text) {
  if (!text.trim()) throw new Error("The editor is empty.");
  const trimmed = text.trim();
  const parsed = trimmed.startsWith("{") || trimmed.startsWith("[")
    ? JSON.parse(trimmed)
    : jsyaml.load(trimmed, { schema });
  if (parsed === null || Array.isArray(parsed) || typeof parsed !== "object") {
    throw new Error("A Playbook must be a YAML/JSON mapping.");
  }
  return parsed;
}

function walk(value, results = []) {
  if (Array.isArray(value)) value.forEach(item => walk(item, results));
  else if (value && typeof value === "object") {
    if (typeof value.__tag === "string") results.push(value.__tag);
    Object.values(value).forEach(item => walk(item, results));
  }
  return results;
}

function setStatus(type, message) {
  status.className = `status ${type}`;
  status.textContent = message;
}

function renderList(element, items, emptyText) {
  element.replaceChildren();
  if (!items.length) {
    const item = document.createElement("li");
    item.textContent = emptyText;
    element.append(item);
    return;
  }
  items.forEach(text => {
    const item = document.createElement("li");
    item.textContent = text;
    element.append(item);
  });
}

function validate() {
  try {
    parsedDocument = parseDocument(editor.value);
    const tags = walk(parsedDocument);
    const uniqueTags = [...new Set(tags)];
    const foundWarnings = [];

    if (!Array.isArray(parsedDocument.actions)) foundWarnings.push("No actions array was found.");
    if (!parsedDocument.title) foundWarnings.push("A title is recommended.");
    if (!parsedDocument.description) foundWarnings.push("A description is recommended.");

    actionCount.textContent = Array.isArray(parsedDocument.actions) ? parsedDocument.actions.length : "0";
    tagCount.textContent = uniqueTags.length;
    fileSize.textContent = bytes(editor.value);
    renderList(actionList, uniqueTags.length ? uniqueTags : ["No tagged actions"], "No tagged actions");
    renderList(warnings, foundWarnings, "No warnings");
    setStatus("success", "Valid Playbook structure");
  } catch (error) {
    parsedDocument = null;
    actionCount.textContent = "0";
    tagCount.textContent = "0";
    renderList(actionList, [], "None");
    renderList(warnings, [error.message], "No warnings");
    setStatus("error", "Validation failed");
  }
}

async function readFile(file) {
  editor.value = await file.text();
  fileSize.textContent = bytes(editor.value);
  validate();
}

document.querySelector("#validate").addEventListener("click", validate);
document.querySelector("#loadExample").addEventListener("click", () => {
  editor.value = example;
  validate();
});

document.querySelector("#download").addEventListener("click", () => {
  validate();
  if (!parsedDocument) return;
  const blob = new Blob([JSON.stringify(parsedDocument, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "playbook.json";
  link.click();
  URL.revokeObjectURL(url);
});

document.querySelector("#copy").addEventListener("click", async () => {
  validate();
  if (!parsedDocument) return;
  await navigator.clipboard.writeText(JSON.stringify(parsedDocument, null, 2));
  setStatus("success", "JSON copied to clipboard");
});

fileInput.addEventListener("change", event => {
  if (event.target.files[0]) readFile(event.target.files[0]);
});

for (const eventName of ["dragenter", "dragover"]) {
  dropZone.addEventListener(eventName, event => {
    event.preventDefault();
    dropZone.classList.add("dragging");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  dropZone.addEventListener(eventName, event => {
    event.preventDefault();
    dropZone.classList.remove("dragging");
  });
}
dropZone.addEventListener("drop", event => {
  if (event.dataTransfer.files[0]) readFile(event.dataTransfer.files[0]);
});

editor.value = example;
validate();
