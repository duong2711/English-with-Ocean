const $ = (id) => document.getElementById(id);
const KEY = "ldd_lead_capture_queue";
const PROMO = "ldd_lead_capture_promo";
const labels = {
  basic: "Mất gốc / học lại",
  parent: "Phụ huynh tìm gia sư",
  speaking: "Giao tiếp / luyện nói",
  worker: "Người đi làm",
  longterm: "Học lâu dài / lộ trình",
  other: "Khác"
};
let queue = [];
let currentId = null;
let selectedImage = "";
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
  if (Array.isArray(saved)) queue = saved;
} catch (_) {}

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function esc(value) {
  return String(value || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
function isFacebookUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /(^|\.)facebook\.com$/i.test(url.hostname);
  } catch (_) { return false; }
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(queue));
    render();
    return true;
  } catch (_) {
    $("status").textContent = "Không lưu được. Bộ nhớ extension có thể đã đầy; hãy giảm số ảnh hoặc xuất file sao lưu.";
    return false;
  }
}
function render() {
  const host = $("queue");
  host.innerHTML = "<h3>Hàng duyệt (" + queue.length + ")</h3>" + queue.slice().reverse().map((x) => {
    const text = String(x.text || "");
    return '<div class="item"><div class="small">' +
      esc(labels[x.category] || x.category) + " · " + (Number(x.score) || 0) + " điểm · " +
      (x.status === "approved" ? "Đã duyệt" : "Chờ duyệt") + '</div>' +
      '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">Mở bài viết</a>' +
      "<p>" + esc(text.slice(0, 220)) + "</p>" +
      (x.image ? '<img style="max-width:100%;max-height:160px;border-radius:8px" src="' + esc(x.image) + '">' +
        '<p><a download="ldd-promo-image.webp" href="' + esc(x.image) + '">Lưu ảnh quảng bá</a></p>' :
        '<p class="small">Chưa có ảnh quảng bá trong bài này.</p>') +
      (x.comment ? "<p><b>Bình luận:</b> " + esc(x.comment.slice(0, 180)) + "</p>" : "") +
      '<div class="row"><button data-load="' + esc(x.id) + '" class="secondary">Mở để sửa</button>' +
      '<button data-del="' + esc(x.id) + '" class="secondary">Xóa</button></div></div>';
  }).join("");
  host.querySelectorAll("[data-load]").forEach((button) => {
    button.onclick = () => loadItem(button.dataset.load);
  });
  host.querySelectorAll("[data-del]").forEach((button) => {
    button.onclick = () => deleteItem(button.dataset.del);
  });
}
function classify(text) {
  const value = String(text || "").toLowerCase();
  const groups = [
    ["basic", ["mất gốc", "hổng kiến thức", "học lại từ đầu", "yếu tiếng anh"]],
    ["parent", ["tìm gia sư", "cần gia sư", "tìm giáo viên", "con học tiếng anh"]],
    ["speaking", ["giao tiếp", "luyện nói", "speaking"]],
    ["worker", ["người đi làm", "phỏng vấn", "tiếng anh công việc"]],
    ["longterm", ["lộ trình", "cải thiện tiếng anh"]]
  ];
  let score = 0, category = "other";
  for (const [id, terms] of groups) {
    const hits = terms.filter((term) => value.includes(term));
    if (hits.length) {
      score += hits.length * 2;
      if (category === "other") category = id;
    }
  }
  return { category, score };
}
function draftComment(category, promo) {
  const intro = {
    basic: "Chào bạn, mình là Dương, gia sư tiếng Anh. Mình có nhận hỗ trợ người học mất gốc hoặc hổng kiến thức, bắt đầu lại từ nền tảng và xác định phần đang yếu qua trao đổi, bài test đầu vào. ",
    parent: "Chào bạn, mình là Dương, gia sư tiếng Anh. Mình hỗ trợ học sinh tiểu học và THCS, điều chỉnh nội dung theo trình độ và tình hình học trên lớp. ",
    speaking: "Chào bạn, mình là Dương, gia sư tiếng Anh. Với mục tiêu giao tiếp, mình ưu tiên xác định trình độ và tình huống sử dụng tiếng Anh rồi xây dựng nội dung luyện phù hợp. ",
    worker: "Chào bạn, mình là Dương, gia sư tiếng Anh. Với người đi làm, mình có thể trao đổi mục tiêu và sắp xếp lộ trình theo năng lực, lịch học thực tế. ",
    longterm: "Chào bạn, mình là Dương, gia sư tiếng Anh. Mình chú trọng lộ trình có thể điều chỉnh theo năng lực và kết quả học tập, thay vì áp dụng một chương trình cố định cho tất cả. ",
    other: "Chào bạn, mình là Dương, gia sư tiếng Anh. Mình xin chia sẻ một nguồn tham khảo nếu bạn đang quan tâm đến việc học tiếng Anh. "
  }[category] || "";
  const strengths = "Học viên được làm bài test để xác định trình độ, có website tự học riêng để luyện nghe, phát âm, từ vựng và bài tập ngoài giờ; bài tập sau buổi học, bài kiểm tra theo chương và hệ thống Zalo tự động nhắc học. Có thể trao đổi ban đầu khoảng 30 phút để xác định nhu cầu. ";
  const extra = String(promo || "").trim();
  return intro + strengths + (extra ? extra + " " : "") +
    "Website: https://lddenglish.page/ | Zalo: 0988007529 (nhắn tin để trao đổi thêm).";
}
function loadItem(id) {
  const item = queue.find((entry) => entry.id === id);
  if (!item) return;
  currentId = id;
  $("url").value = item.url || "";
  $("text").value = item.text || "";
  $("category").value = item.category || "other";
  $("comment").value = item.comment || "";
  selectedImage = item.image || "";
  showImage();
  $("status").textContent = "Đang mở bài đã lưu để sửa hoặc duyệt.";
}
function deleteItem(id) {
  if (!confirm("Xóa bài này khỏi hàng duyệt?")) return;
  queue = queue.filter((entry) => entry.id !== id);
  if (currentId === id) currentId = null;
  persist();
}
function showImage() {
  const host = $("imagePreview");
  host.replaceChildren();
  if (!selectedImage) return;
  const img = document.createElement("img");
  img.src = selectedImage;
  img.alt = "Ảnh quảng bá LDD";
  img.style.cssText = "max-width:100%;max-height:180px;border-radius:8px";
  const remove = document.createElement("button");
  remove.id = "removeImage";
  remove.className = "secondary";
  remove.textContent = "Bỏ ảnh";
  remove.onclick = () => { selectedImage = ""; showImage(); };
  host.append(img, remove);
}
function optimizeImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Định dạng ảnh không được hỗ trợ."));
      img.onload = () => {
        const max = 1400;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        let data = canvas.toDataURL("image/webp", 0.84);
        if (data.length > 2000000) data = canvas.toDataURL("image/jpeg", 0.72);
        if (data.length > 2200000) reject(new Error("Ảnh sau tối ưu vẫn quá lớn. Hãy chọn ảnh nhẹ hơn."));
        else resolve(data);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
$("promo").value = localStorage.getItem(PROMO) || "";
$("promo").addEventListener("change", () => localStorage.setItem(PROMO, $("promo").value));
$("promoImage").onchange = async () => {
  const file = $("promoImage").files && $("promoImage").files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) { $("status").textContent = "Chỉ chọn file ảnh."; return; }
  if (file.size > 5000000) { $("status").textContent = "Ảnh gốc tối đa 5 MB; extension sẽ tự tối ưu trước khi lưu."; return; }
  try {
    selectedImage = await optimizeImage(file);
    showImage();
    $("status").textContent = "Đã tối ưu và nạp ảnh quảng bá. Ảnh sẽ được gắn vào file xuất cho website.";
  } catch (error) { $("status").textContent = error.message; }
};
$("capture").onclick = async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) { $("status").textContent = "Không tìm thấy tab."; return; }
    chrome.tabs.sendMessage(tab.id, { type: "LDD_CAPTURE_SELECTION" }, (result) => {
      if (chrome.runtime.lastError) { $("status").textContent = "Mở lại trang Facebook sau khi cài extension."; return; }
      if (!result || !result.text) { $("status").textContent = "Bạn hãy bôi đen nội dung bài viết trước."; return; }
      $("url").value = result.postUrl || result.url || "";
      $("text").value = result.text;
      currentId = null;
      const guessed = classify(result.text);
      $("category").value = guessed.category;
      $("status").textContent = result.postUrl
        ? "Đã lấy văn bản và tìm được link bài có thể dùng. Vẫn kiểm tra lại link trước khi lưu."
        : "Đã lấy văn bản. Hãy mở bài viết riêng và dán permalink chính xác vào ô link.";
    });
  } catch (error) { $("status").textContent = "Capture lỗi: " + error.message; }
};
$("save").onclick = () => {
  const text = $("text").value.trim(), url = $("url").value.trim();
  if (!text || !isFacebookUrl(url)) { $("status").textContent = "Cần link Facebook hợp lệ và nội dung bài."; return; }
  const existing = currentId ? queue.find((entry) => entry.id === currentId) : null;
  const duplicate = queue.find((entry) => entry.id !== currentId &&
    (entry.url === url || String(entry.text || "").trim().toLowerCase() === text.toLowerCase()));
  if (duplicate) { $("status").textContent = "Bài này đã có trong hàng duyệt. Hãy mở bản ghi cũ để sửa."; return; }
  const category = $("category").value;
  if (existing) {
    Object.assign(existing, { url, text, category, ...classify(text), image: selectedImage, updatedAt: new Date().toISOString() });
  } else {
    queue.push({ id: uid(), url, text, ...classify(text), category, image: selectedImage,
      createdAt: new Date().toISOString(), status: "review" });
  }
  currentId = null;
  if (persist()) $("status").textContent = "Đã lưu bài vào hàng duyệt cục bộ.";
};
$("draft").onclick = () => {
  const text = $("text").value.trim();
  if (!text) { $("status").textContent = "Capture nội dung bài trước."; return; }
  $("comment").value = draftComment($("category").value, $("promo").value);
  $("status").textContent = "Đã soạn bình luận theo nhu cầu, thế mạnh LDD, website và Zalo. Đây là mẫu cục bộ; hãy đọc lại trước khi dùng.";
};
$("copy").onclick = () => {
  const value = $("comment").value.trim();
  if (!value) { $("status").textContent = "Chưa có bình luận."; return; }
  navigator.clipboard.writeText(value).then(() => {
    $("status").textContent = "Đã copy bình luận.";
  }).catch(() => { $("status").textContent = "Không copy được; hãy copy thủ công."; });
};
$("approve").onclick = () => {
  const url = $("url").value.trim(), text = $("text").value.trim(), comment = $("comment").value.trim();
  if (!text || !isFacebookUrl(url) || !comment) {
    $("status").textContent = "Cần link Facebook, nội dung và gợi ý bình luận.";
    return;
  }
  let item = queue.find((entry) => entry.id === currentId);
  if (!item) item = queue.find((entry) => entry.url === url);
  if (item) {
    Object.assign(item, { url, text, comment, image: selectedImage, category: $("category").value,
      status: "approved", reviewedAt: new Date().toISOString() });
  } else {
    const category = $("category").value;
    queue.push({ id: uid(), url, text, ...classify(text), category, comment, image: selectedImage,
      status: "approved", createdAt: new Date().toISOString(), reviewedAt: new Date().toISOString() });
  }
  currentId = null;
  if (persist()) $("status").textContent = "Đã đánh dấu duyệt. Chưa đăng lên Facebook.";
};
function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("export").onclick = () => {
  downloadJson("ldd-facebook-leads-backup.json", queue);
  $("status").textContent = "Đã xuất file sao lưu hàng duyệt.";
};
$("exportCloud").onclick = () => {
  const images = [];
  const leads = queue.map((item) => {
    let promoImageKey = "";
    if (item.image) {
      let index = images.indexOf(item.image);
      if (index < 0) { index = images.length; images.push(item.image); }
      promoImageKey = String(index);
    }
    return {
      id: item.id, link: item.url, text: String(item.text || "").slice(0, 2500),
      score: item.score || 0, categoryId: item.category,
      category: labels[item.category] || item.category,
      hits: [], intents: [], excluded: [], secondary: "",
      createdAt: item.createdAt || new Date().toISOString(),
      state: item.status === "approved" ? "Đã duyệt – chờ bạn đăng" : "Mới",
      comment: item.comment || "", promoImageKey
    };
  });
  downloadJson("ldd-facebook-leads-import.json", { format: "ldd-facebook-leads", version: 1, leads, images });
  $("status").textContent = "Đã xuất file tương thích website. Bình luận và ảnh được đóng gói; ảnh chỉ xuất một lần dù dùng chung cho nhiều bài.";
};
showImage();
render();
