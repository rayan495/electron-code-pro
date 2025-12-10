const editorDiv = document.getElementById("editor");
const newButton = document.getElementById("btn-new");
const openButton = document.getElementById("btn-open");
const saveButton = document.getElementById("btn-save");
const fileName = document.getElementById("filename-span");
const fileType = document.getElementById("type-span");
const tabBar = document.getElementById("tab-bar");
const themeButton = document.getElementById("btn-theme");
const recentList = document.getElementById("recent-list");

let tabs = [];
let currentTabIndex = -1;

let editor = CodeMirror(editorDiv, {
  value: "",
  mode: "javascript",
  theme: "dracula",
  lineNumbers: true,
});

function updateInfo(name, type) {
  fileName.innerText = name || "";
  fileType.innerText = type || "No document loaded";
}

function renderTabs() {
  const tabContainer = document.getElementById("tab-bar");
  tabContainer.innerHTML = "";

  tabs.forEach((tab, index) => {
    const tabElement = document.createElement("div");
    tabElement.className = "tab";
    if (index === currentTabIndex) tabElement.classList.add("active");

    let label = tab.filePath ? tab.filePath.split(/[/\\]/).pop() : "Untitled";

    if (tab.isDirty) label += " *";

    const labelSpan = document.createElement("span");
    labelSpan.className = "tab-label";
    labelSpan.innerText = label;

    const closeBtn = document.createElement("span");
    closeBtn.innerText = "✖";
    closeBtn.className = "close-btn";

    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeTab(index);
    });

    tabElement.addEventListener("click", () => switchTab(index));

    tabElement.appendChild(labelSpan);
    tabElement.appendChild(closeBtn);

    tabContainer.appendChild(tabElement);
  });
}

function switchTab(index) {
  if (index < 0 || index >= tabs.length) return;

  if (currentTabIndex >= 0) {
    tabs[currentTabIndex].content = editor.getValue();
  }

  currentTabIndex = index;
  const tab = tabs[currentTabIndex];

  editor.setValue(tab.content);

  let mode = "javascript";
  let typeStr = "JavaScript";
  if (tab.filePath) {
    if (tab.filePath.endsWith(".html")) {
      mode = "htmlmixed";
      typeStr = "HTML";
    } else if (tab.filePath.endsWith(".css")) {
      mode = "css";
      typeStr = "CSS";
    }
  }

  editor.setOption("mode", mode);
  updateInfo(
    tab.filePath ? tab.filePath.split(/[/\\]/).pop() : "Untitled",
    typeStr
  );

  renderTabs();
}

async function closeTab(index) {
  if (index < 0 || index >= tabs.length) return;

  const tab = tabs[index];

  if (tab.isDirty) {
    const fileName = tab.filePath
      ? tab.filePath.split(/[/\\]/).pop()
      : "Untitled";

    const choice = await window.electronAPI.confirmCloseTab(fileName);

    if (choice === 0) {
      const savedPath = await window.electronAPI.saveFile(editor.getValue());
      if (!savedPath) return;

      tab.filePath = savedPath;
      tab.content = editor.getValue();
      tab.isDirty = false;
    } else if (choice === 2) {
      return;
    }
  }

  tabs.splice(index, 1);

  if (tabs.length === 0) {
    currentTabIndex = -1;
    editor.setValue("");
    updateInfo(null);
  } else if (index === currentTabIndex) {
    const newIndex = index < tabs.length ? index : tabs.length - 1;
    switchTab(newIndex);
  } else if (index < currentTabIndex) {
    currentTabIndex--;
  }

  renderTabs();
}

function applyTheme(theme) {
  editor.setOption("theme", theme);
  themeButton.innerText = theme === "dracula" ? "Theme: Dark" : "Theme: Light";
  localStorage.setItem("appTheme", theme);
}

const savedTheme = localStorage.getItem("appTheme") || "dracula";
applyTheme(savedTheme);

themeButton.addEventListener("click", () => {
  const current = editor.getOption("theme");
  const next = current === "dracula" ? "eclipse" : "dracula";
  applyTheme(next);
});

newButton.addEventListener("click", () => {
  const newTab = {
    filePath: null,
    content: "",
    isDirty: false,
  };
  tabs.push(newTab);
  switchTab(tabs.length - 1);
});

openButton.addEventListener("click", async () => {
  const fileEntry = await window.electronAPI.openFile();
  if (!fileEntry) return;

  console.log(fileEntry);

  // Check if the file is already open
  const existingIndex = tabs.findIndex(
    (tab) => tab.filePath === fileEntry.filePath
  );
  if (existingIndex >= 0) {
    switchTab(existingIndex);
    currentTabIndex = existingIndex;
    return;
  }

  // Open new tab
  const newTab = {
    filePath: fileEntry.filePath,
    content: fileEntry.content,
    isDirty: false,
  };
  tabs.push(newTab);
  switchTab(tabs.length - 1);

  // Add to recent files
  await window.electronAPI.recentAdd(fileEntry.filePath);
  loadRecentFiles(); // Refresh recent files list
});

saveButton.addEventListener("click", async () => {
  if (currentTabIndex < 0 || !tabs[currentTabIndex]) return;

  const currentTab = tabs[currentTabIndex];
  const content = editor.getValue();

  const filePath = await window.electronAPI.saveFile(content);
  if (!filePath) return;

  currentTab.content = content;
  currentTab.filePath = filePath;
  currentTab.isDirty = false;
  renderTabs();
  switchTab(currentTabIndex);
});

editor.on("change", () => {
  if (currentTabIndex < 0) return;

  const currentTab = tabs[currentTabIndex];
  const content = editor.getValue();

  currentTab.isDirty = content !== currentTab.content;
  renderTabs();
});

editor.dispatch = function (tr) {
  EditorView.prototype.dispatch.call(editor, tr);

  if (currentTabIndex >= 0) {
    const currentTab = tabs[currentTabIndex];
    currentTab.isDirty = editor.state.doc.toString() !== currentTab.content;
    renderTabs();
  }
};

renderTabs();

function shortcutkeys(event) {
  if (event.ctrlKey && event.key.toUpperCase() === "S") {
    saveButton.click();
  }

  if (event.ctrlKey && event.key.toUpperCase() === "N") {
    newButton.click();
  }

  if (event.ctrlKey && event.key.toUpperCase() === "O") {
    openButton.click();
  }
}

window.addEventListener("keydown", (event) => {
  if (event.ctrlKey && ["S", "O", "N"].includes(event.key.toUpperCase())) {
    event.preventDefault();
    shortcutkeys(event);
  }
});

function renderRecentFiles(files) {
  recentList.innerHTML = "";

  files.forEach((file) => {
    const li = document.createElement("li");
    li.innerText = file.split(/[/\\]/).pop();
    li.title = file;

    li.addEventListener("click", async () => {
      const fileEntry = await window.electronAPI.openFileDirect(file);
      if (fileEntry) openLoadedFile(fileEntry);
    });

    recentList.appendChild(li);
  });
}

async function openLoadedFile(fileEntry) {
  // Check if already open
  const existingIndex = tabs.findIndex(
    (tab) => tab.filePath === fileEntry.filePath
  );

  if (existingIndex >= 0) {
    switchTab(existingIndex);
    return;
  }

  const newTab = {
    filePath: fileEntry.filePath,
    content: fileEntry.content,
    isDirty: false,
  };

  tabs.push(newTab);
  switchTab(tabs.length - 1);

  await window.electronAPI.recentAdd(fileEntry.filePath);
  loadRecentFiles();
}

async function loadRecentFiles() {
  const files = await window.electronAPI.recentLoad();
  renderRecentFiles(files);
}

loadRecentFiles();
