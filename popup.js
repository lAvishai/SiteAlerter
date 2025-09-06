(function() {
  /** storage keys */
  const KEY = "rules";
  const POSITION_KEY = "position";

  /** elements */
  const addForm = document.getElementById("addForm");
  const keywordInput = document.getElementById("keyword");
  const nameInput = document.getElementById("name");
  const colorInput = document.getElementById("color");
  const ruleTable = document.getElementById("ruleTable");
  const ruleBody = document.getElementById("ruleBody");
  const emptyState = document.getElementById("emptyState");
  const importBtn = document.getElementById("importBtn");
  const importFile = document.getElementById("importFile");
  const exportBtn = document.getElementById("exportBtn");
  const positionCells = document.querySelectorAll(".position-grid .cell");

  let rules = [];
  let position = { vert: 'top', horz: 'center' };

  function save(newRules) {
    return new Promise((resolve) => {
      chrome.storage.sync.set({ [KEY]: newRules }, () => resolve());
    });
  }

  function savePosition(newPosition) {
    return new Promise((resolve) => {
      chrome.storage.sync.set({ [POSITION_KEY]: newPosition }, () => resolve());
    });
  }

  function load() {
    return new Promise((resolve) => {
      chrome.storage.sync.get({ [KEY]: [] }, (res) => {
        rules = Array.isArray(res[KEY]) ? res[KEY] : [];
        resolve(rules);
      });
    });
  }

  // Update position grid UI
  function updatePositionGrid() {
    positionCells.forEach(cell => {
      const isActive = cell.dataset.vert === position.vert && 
                      cell.dataset.horz === position.horz;
      cell.classList.toggle('active', isActive);
    });
  }

  function render() {
    ruleBody.innerHTML = "";
    if (!rules.length) {
      emptyState.classList.remove("hidden");
      ruleTable.classList.add("hidden");
      return;
    }
    emptyState.classList.add("hidden");
    ruleTable.classList.remove("hidden");

    rules.forEach((r, idx) => {
      const tr = document.createElement("tr");

      // Keyword (editable)
      const tdKeyword = document.createElement("td");
      const kw = document.createElement("input");
      kw.className = "inline";
      kw.type = "text";
      kw.value = r.keyword || "";
      kw.addEventListener("change", () => {
        rules[idx].keyword = kw.value.trim();
        save(rules);
      });
      tdKeyword.appendChild(kw);

      // Name (editable)
      const tdName = document.createElement("td");
      const nn = document.createElement("input");
      nn.className = "inline";
      nn.type = "text";
      nn.value = r.name || "";
      nn.addEventListener("change", () => {
        rules[idx].name = nn.value.trim();
        save(rules);
      });
      tdName.appendChild(nn);

      // Color (editable)
      const tdColor = document.createElement("td");
      const col = document.createElement("input");
      col.type = "color";
      col.value = (r.color && /^#([0-9a-f]{6})$/i.test(r.color)) ? r.color : "#222222";
      col.addEventListener("change", () => {
        rules[idx].color = col.value;
        save(rules);
      });
      tdColor.appendChild(col);

      // Actions
      const tdActions = document.createElement("td");
      tdActions.className = "actions";
      const upBtn = document.createElement("button");
      upBtn.textContent = "↑";
      upBtn.className = "ghost";
      upBtn.title = "Move up";
      upBtn.disabled = idx === 0;
      upBtn.addEventListener("click", () => {
        if (idx > 0) {
          const [item] = rules.splice(idx, 1);
          rules.splice(idx - 1, 0, item);
          save(rules).then(render);
        }
      });

      const downBtn = document.createElement("button");
      downBtn.textContent = "↓";
      downBtn.className = "ghost";
      downBtn.title = "Move down";
      downBtn.disabled = idx === rules.length - 1;
      downBtn.addEventListener("click", () => {
        if (idx < rules.length - 1) {
          const [item] = rules.splice(idx, 1);
          rules.splice(idx + 1, 0, item);
          save(rules).then(render);
        }
      });

      const delBtn = document.createElement("button");
      delBtn.textContent = "Delete";
      delBtn.className = "secondary";
      delBtn.addEventListener("click", () => {
        rules.splice(idx, 1);
        save(rules).then(render);
      });

      tdActions.appendChild(upBtn);
      tdActions.appendChild(downBtn);
      tdActions.appendChild(delBtn);

      tr.appendChild(tdName);
      tr.appendChild(tdKeyword);
      tr.appendChild(tdColor);
      tr.appendChild(tdActions);

      ruleBody.appendChild(tr);
    });
  }

  addForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const keyword = keywordInput.value.trim();
    const name = nameInput.value.trim();
    const color = colorInput.value || "#222222";
    if (!keyword || !name) return;
    rules.push({ keyword, name, color });
    save(rules).then(() => {
      keywordInput.value = "";
      nameInput.value = "";
      colorInput.value = "#222222";
      render();
    });
  });

  exportBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ rules }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "url-keyword-rules.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  importBtn.addEventListener("click", () => {
    importFile.click();
  });

  importFile.addEventListener("change", () => {
    const file = importFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (data && Array.isArray(data.rules)) {
          rules = data.rules.map(r => ({
            keyword: String(r.keyword || ""),
            name: String(r.name || ""),
            color: String(r.color || "#222222")
          })).filter(r => r.keyword && r.name);
          save(rules).then(render);
        } else {
          alert("Invalid file format.");
        }
      } catch (e) {
        alert("Could not parse file.");
      }
    };
    reader.readAsText(file);
    importFile.value = "";
  });

  // Position grid click handler
  positionCells.forEach(cell => {
    cell.addEventListener('click', () => {
      position = {
        vert: cell.dataset.vert,
        horz: cell.dataset.horz
      };
      updatePositionGrid();
      savePosition(position);
    });
  });

  // Initialize
  Promise.all([
    // Load rules
    load(),
    // Load position
    new Promise(resolve => {
      chrome.storage.sync.get({ [POSITION_KEY]: { vert: 'top', horz: 'center' } }, (res) => {
        position = res[POSITION_KEY];
        updatePositionGrid();
        resolve();
      });
    })
  ]).then(() => {
    render();
  });
})();
