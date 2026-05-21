const exportBtn = document.getElementById("export");
const importBtn = document.getElementById("import");
const fileInput = document.getElementById("file");
const statusEl = document.getElementById("status");

const URL_RE = /https?:\/\/\S+/;

function extractUrls(text) {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const m = line.match(URL_RE);
      return m ? m[0] : null;
    })
    .filter((url) => url !== null);
}

importBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  importBtn.disabled = true;
  exportBtn.disabled = true;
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
    importBtn.disabled = false;
    exportBtn.disabled = false;
    fileInput.value = "";
  }
});

exportBtn.addEventListener("click", async () => {
  exportBtn.disabled = true;
  statusEl.textContent = "取得中...";

  try {
    const tabs = await chrome.tabs.query({});
    const lines = tabs.map((tab) => {
      const title = (tab.title ?? "").replace(/[\t\r\n]+/g, " ").trim();
      const url = tab.url ?? "";
      return `${title}\t${url}`;
    });
    const text = lines.join("\n") + "\n";

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const filename = `tabs-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
      now.getDate(),
    )}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.txt`;

    await chrome.downloads.download({
      url,
      filename,
      saveAs: false,
    });

    statusEl.textContent = `${tabs.length} 件のタブを出力しました`;
  } catch (err) {
    statusEl.textContent = `エラー: ${err.message}`;
  } finally {
    exportBtn.disabled = false;
  }
});
