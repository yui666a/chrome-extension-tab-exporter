const exportBtn = document.getElementById("export");
const importBtn = document.getElementById("import");
const fileInput = document.getElementById("file");
const statusEl = document.getElementById("status");

const URL_RE = /https?:\/\/\S+/;

const pad2 = (n) => String(n).padStart(2, "0");

function setBusy(busy) {
  exportBtn.disabled = busy;
  importBtn.disabled = busy;
}

function extractUrls(text) {
  return text.split(/\r?\n/).flatMap((line) => {
    const m = line.match(URL_RE);
    if (!m) return [];
    const raw = m[0].replace(/[)\],.;]+$/, "");
    try {
      return [new URL(raw).toString()];
    } catch {
      return [];
    }
  });
}

function buildFilename() {
  const now = Temporal.Now.plainDateTimeISO();
  return `tabs-${now.year}${pad2(now.month)}${pad2(now.day)}-${pad2(now.hour)}${pad2(now.minute)}${pad2(now.second)}.txt`;
}

importBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  setBusy(true);
  statusEl.textContent = "読み込み中...";

  try {
    const text = await file.text();
    const urls = extractUrls(text);

    if (urls.length === 0) {
      statusEl.textContent = "URL が見つかりませんでした";
      return;
    }

    await chrome.windows.create({ url: urls, focused: true });
    statusEl.textContent = `${urls.length} 件のタブを開きました`;
  } catch (err) {
    statusEl.textContent = `エラー: ${err.message}`;
  } finally {
    setBusy(false);
    fileInput.value = "";
  }
});

exportBtn.addEventListener("click", async () => {
  setBusy(true);
  statusEl.textContent = "取得中...";

  let objectUrl = null;
  try {
    const tabs = await chrome.tabs.query({});
    const lines = tabs
      .filter((tab) => tab.url)
      .map((tab) => {
        const title = (tab.title ?? "").replace(/[\t\r\n]+/g, " ").trim();
        return `${title}\t${tab.url}`;
      });

    if (lines.length === 0) {
      statusEl.textContent = "出力可能なタブがありません";
      return;
    }

    const blob = new Blob([lines.join("\n") + "\n"], {
      type: "text/plain;charset=utf-8",
    });
    objectUrl = URL.createObjectURL(blob);

    await chrome.downloads.download({
      url: objectUrl,
      filename: buildFilename(),
      saveAs: false,
    });

    statusEl.textContent = `${lines.length} 件のタブを出力しました`;
  } catch (err) {
    statusEl.textContent = `エラー: ${err.message}`;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    setBusy(false);
  }
});
