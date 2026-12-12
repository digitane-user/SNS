const SUPABASE_URL = "https://spbrioyxcvnxpewjpqoy.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ra4d4kQW-snr0g4TD3AvLw_kZdoap43";
const supabase = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const form = document.getElementById("post-form");
const textInput = document.getElementById("post-text");
const imageInput = document.getElementById("image-file");
const preview = document.getElementById("image-preview");
const previewImage = document.getElementById("preview-image");
const formMessage = document.getElementById("form-message");
const feedList = document.getElementById("feed-list");
const submitButton = document.getElementById("submit-button");
const storageError = document.getElementById("storage-error");
const postCount = document.getElementById("post-count");
const charCount = document.getElementById("char-count");
const profileDialog = document.getElementById("profile-dialog");
const profileForm = document.getElementById("profile-form");
const profileNameInput = document.getElementById("profile-name-input");
const profileHandleInput = document.getElementById("profile-handle-input");
const profileAvatarInput = document.getElementById("profile-avatar-input");
const profileCoverInput = document.getElementById("profile-cover-input");
const profileMessage = document.getElementById("profile-message");
const saveProfileButton = document.getElementById("save-profile");
const profileAvatarPreview = document.getElementById("avatar-preview");
const profileCoverPreview = document.getElementById("cover-preview");
const profileRecordId = "__mori_profile__";

let selectedImage = null;
let previewUrl = "";
let posts = [];
let profile = { id: profileRecordId, name: "マイページ", handle: "my_mori", avatar_url: null, cover_url: null };
let selectedAvatar = null;
let selectedCover = null;
let clearAvatar = false;
let clearCover = false;
const profilePreviewUrls = { avatar: "", cover: "" };

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function setFormMessage(message, isError) {
  formMessage.textContent = message;
  formMessage.style.color = isError ? "#a33f42" : "#52775b";
}

function setStorageError(message) {
  storageError.textContent = message;
  storageError.classList.toggle("visible", Boolean(message));
}

function supabaseSetupMessage(error) {
  const detail = String(error?.message || error || "");
  if (error?.code === "PGRST205" || detail.includes("Could not find the table") || detail.includes("relation") && detail.includes("does not exist")) {
    return "Supabaseのテーブルが未作成です。supabase-setup.sqlをSQL Editorで実行してください。";
  }
  return detail || "Supabaseへの接続に失敗しました。";
}

function profileInitial() {
  return profile.name.trim().slice(0, 1) || "M";
}

function applyAvatar(element) {
  element.replaceChildren();
  if (profile.avatar_url) {
    const image = document.createElement("img");
    image.className = "avatar-photo";
    image.alt = "";
    image.src = profile.avatar_url;
    element.append(image);
  } else {
    element.textContent = profileInitial();
  }
}

function renderProfile() {
  document.getElementById("profile-name").textContent = profile.name;
  document.querySelector(".profile-handle").textContent = `@${profile.handle || "my_mori"}`;
  applyAvatar(document.getElementById("profile-avatar"));
  applyAvatar(document.getElementById("composer-avatar"));

  const cover = document.getElementById("profile-cover");
  cover.replaceChildren();
  if (profile.cover_url) {
    const image = document.createElement("img");
    image.className = "cover-photo";
    image.alt = "";
    image.src = profile.cover_url;
    cover.append(image);
  }
}

function updateProfilePreview(kind, blob) {
  const image = kind === "avatar" ? profileAvatarPreview : profileCoverPreview;
  if (profilePreviewUrls[kind]) URL.revokeObjectURL(profilePreviewUrls[kind]);
  profilePreviewUrls[kind] = "";
  const source = blob || (kind === "avatar"
    ? (clearAvatar ? null : profile.avatar_url)
    : (clearCover ? null : profile.cover_url));
  if (!source) {
    image.removeAttribute("src");
    image.classList.remove("visible");
    return;
  }
  if (blob) {
    profilePreviewUrls[kind] = URL.createObjectURL(blob);
    image.src = profilePreviewUrls[kind];
  } else {
    image.src = source;
  }
  image.classList.add("visible");
}

function openProfileEditor() {
  selectedAvatar = null;
  selectedCover = null;
  clearAvatar = false;
  clearCover = false;
  profileForm.reset();
  profileNameInput.value = profile.name;
  profileHandleInput.value = profile.handle || "my_mori";
  profileMessage.textContent = "";
  updateProfilePreview("avatar", null);
  updateProfilePreview("cover", null);
  profileDialog.showModal();
}

function closeProfileEditor() {
  if (profilePreviewUrls.avatar) URL.revokeObjectURL(profilePreviewUrls.avatar);
  if (profilePreviewUrls.cover) URL.revokeObjectURL(profilePreviewUrls.cover);
  profilePreviewUrls.avatar = "";
  profilePreviewUrls.cover = "";
  selectedAvatar = null;
  selectedCover = null;
  clearAvatar = false;
  clearCover = false;
  profileDialog.close();
}

function clearPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = "";
  selectedImage = null;
  previewImage.removeAttribute("src");
  preview.classList.remove("visible");
  imageInput.value = "";
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(timestamp));
}

function createPostElement(post) {
  const article = document.createElement("article");
  article.className = "card post-card";

  const header = document.createElement("div");
  header.className = "post-header";
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.setAttribute("aria-hidden", "true");
  applyAvatar(avatar);
  const author = document.createElement("div");
  author.className = "post-author";
  const name = document.createElement("strong");
  name.textContent = post.author_name || profile.name;
  const meta = document.createElement("span");
  meta.className = "post-meta";
  meta.textContent = formatDate(post.createdAt);
  author.append(name, meta);

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-post";
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";
  deleteButton.dataset.id = post.id;
  deleteButton.setAttribute("aria-label", "この投稿を削除");
  deleteButton.textContent = "···";
  header.append(avatar, author, deleteButton);

  const actions = document.createElement("div");
  actions.className = "post-actions";
  const likeButton = document.createElement("button");
  likeButton.className = `like-button${post.liked ? " liked" : ""}`;
  likeButton.type = "button";
  likeButton.dataset.action = "like";
  likeButton.dataset.id = post.id;
  likeButton.setAttribute("aria-pressed", String(Boolean(post.liked)));
  likeButton.innerHTML = `<span aria-hidden="true">${post.liked ? "♥" : "♡"}</span><span>${post.liked ? "いいね済み" : "いいね"} · ${post.likes || 0}</span>`;
  actions.append(likeButton);

  const replies = post.replies || [];
  const replySection = document.createElement("details");
  replySection.className = "reply-section";
  replySection.open = replies.length > 0;
  const replySummary = document.createElement("summary");
  replySummary.textContent = `返信する · ${replies.length}`;
  const replyList = document.createElement("div");
  replyList.className = "reply-list";
  replies.forEach((reply) => {
    const replyItem = document.createElement("div");
    replyItem.className = "reply-item";
    const replyAvatar = document.createElement("div");
    replyAvatar.className = "avatar";
    replyAvatar.setAttribute("aria-hidden", "true");
    applyAvatar(replyAvatar);
    const replyBody = document.createElement("div");
    replyBody.className = "reply-body";
    const replyAuthor = document.createElement("span");
    replyAuthor.className = "reply-author";
    replyAuthor.textContent = reply.author_name || profile.name;
    const replyText = document.createElement("p");
    replyText.className = "reply-text";
    replyText.textContent = reply.text;
    replyBody.append(replyAuthor, replyText);
    replyItem.append(replyAvatar, replyBody);
    replyList.append(replyItem);
  });

  const replyForm = document.createElement("form");
  replyForm.className = "reply-form";
  replyForm.dataset.action = "reply";
  replyForm.dataset.id = post.id;
  const replyInput = document.createElement("input");
  replyInput.className = "reply-input";
  replyInput.type = "text";
  replyInput.maxLength = 200;
  replyInput.placeholder = "返信を書く...";
  replyInput.setAttribute("aria-label", "返信を書く");
  replyInput.required = true;
  const replyButton = document.createElement("button");
  replyButton.className = "reply-submit";
  replyButton.type = "submit";
  replyButton.textContent = "返信";
  replyForm.append(replyInput, replyButton);
  replySection.append(replySummary, replyList, replyForm);
  article.append(header);
  if (post.text) {
    const caption = document.createElement("p");
    caption.className = "post-text";
    caption.textContent = post.text;
    article.append(caption);
  }
  if (post.image_url) {
    const image = document.createElement("img");
    image.className = "post-image";
    image.alt = "投稿された写真";
    image.src = post.image_url;
    article.append(image);
  }
  article.append(actions, replySection);
  return article;
}

function renderPosts() {
  feedList.replaceChildren();
  postCount.textContent = String(posts.length);
  if (posts.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const illustration = document.createElement("div");
    illustration.className = "empty-illustration";
    illustration.setAttribute("aria-hidden", "true");
    illustration.textContent = "🍃";
    const heading = document.createElement("h2");
    heading.textContent = "タイムラインはまだ空っぽ";
    const message = document.createElement("p");
    message.textContent = "世界中のみんなに見てもらえる投稿を残してみましょう。";
    empty.append(illustration, heading, message);
    feedList.append(empty);
    return;
  }
  posts.slice().sort((a, b) => b.createdAt - a.createdAt).forEach((post) => feedList.append(createPostElement(post)));
}

async function uploadImage(file, folder) {
  const extension = (file.name.split(".").pop() || "jpg").replace(/[^a-z0-9]/gi, "").toLowerCase();
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  const { error } = await supabase.storage.from("mori-images").upload(path, file, {
    cacheControl: "3600",
    upsert: false
  });
  if (error) throw error;
  const { data } = supabase.storage.from("mori-images").getPublicUrl(path);
  return data.publicUrl;
}

async function loadProfile() {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", profileRecordId).maybeSingle();
  if (error) throw error;
  if (data) profile = { ...profile, ...data };
}

async function loadPosts() {
  const { data, error } = await supabase.from("posts").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  posts = (data || []).map((post) => ({
    ...post,
    createdAt: new Date(post.created_at).getTime()
  }));
  renderPosts();
}

textInput.addEventListener("input", () => {
  charCount.textContent = String(textInput.value.length);
});

imageInput.addEventListener("change", () => {
  const file = imageInput.files && imageInput.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    clearPreview();
    setFormMessage("画像ファイルを選んでください。", true);
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    clearPreview();
    setFormMessage("画像は10MB以下のファイルを選んでください。", true);
    return;
  }
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  selectedImage = file;
  previewUrl = URL.createObjectURL(file);
  previewImage.src = previewUrl;
  preview.classList.add("visible");
  setFormMessage("", false);
});

document.getElementById("remove-image").addEventListener("click", () => {
  clearPreview();
  setFormMessage("画像を取り除きました。", false);
});

function handleProfileImageChange(kind, input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    input.value = "";
    profileMessage.textContent = "画像ファイルを選んでください。";
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    input.value = "";
    profileMessage.textContent = "画像は10MB以下のファイルを選んでください。";
    return;
  }
  if (kind === "avatar") selectedAvatar = file;
  else selectedCover = file;
  if (kind === "avatar") clearAvatar = false;
  else clearCover = false;
  updateProfilePreview(kind, file);
  profileMessage.textContent = "";
}

profileAvatarInput.addEventListener("change", () => handleProfileImageChange("avatar", profileAvatarInput));
profileCoverInput.addEventListener("change", () => handleProfileImageChange("cover", profileCoverInput));
document.getElementById("open-profile-editor").addEventListener("click", openProfileEditor);
document.querySelector("[data-open-profile-editor]").addEventListener("click", openProfileEditor);
document.getElementById("close-profile-editor").addEventListener("click", closeProfileEditor);
document.getElementById("cancel-profile-editor").addEventListener("click", closeProfileEditor);
document.getElementById("remove-avatar-image").addEventListener("click", () => {
  selectedAvatar = null;
  clearAvatar = true;
  profileAvatarInput.value = "";
  updateProfilePreview("avatar", null);
});
document.getElementById("remove-cover-image").addEventListener("click", () => {
  selectedCover = null;
  clearCover = true;
  profileCoverInput.value = "";
  updateProfilePreview("cover", null);
});
profileDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeProfileEditor();
});

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = profileNameInput.value.trim();
  if (!name) {
    profileMessage.textContent = "ユーザー名を入力してください。";
    return;
  }
  const handle = profileHandleInput.value.trim();
  if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]{0,23}$/u.test(handle)) {
    profileMessage.textContent = "ユーザーIDは日本語・英数字・「_」「.」「-」で入力してください。";
    return;
  }

  saveProfileButton.disabled = true;
  profileMessage.textContent = "プロフィールを保存しています...";
  try {
    const avatarUrl = clearAvatar ? null : (selectedAvatar ? await uploadImage(selectedAvatar, "profiles") : profile.avatar_url);
    const coverUrl = clearCover ? null : (selectedCover ? await uploadImage(selectedCover, "profiles") : profile.cover_url);
    const updatedProfile = { id: profileRecordId, name, handle, avatar_url: avatarUrl, cover_url: coverUrl };
    const { error } = await supabase.from("profiles").upsert(updatedProfile);
    if (error) throw error;
    profile = updatedProfile;
    renderProfile();
    renderPosts();
    setStorageError("");
    closeProfileEditor();
  } catch (error) {
    profileMessage.textContent = error.message || "プロフィールを保存できませんでした。";
  } finally {
    saveProfileButton.disabled = false;
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = textInput.value.trim();
  if (!text && !selectedImage) {
    setFormMessage("写真か言葉のどちらかを入力してください。", true);
    return;
  }

  submitButton.disabled = true;
  setFormMessage("世界に公開する投稿を保存しています...", false);
  try {
    const imageUrl = selectedImage ? await uploadImage(selectedImage, "posts") : null;
    const post = {
      id: createId(),
      text,
      image_url: imageUrl,
      author_name: profile.name,
      created_at: new Date().toISOString(),
      liked: false,
      likes: 0,
      replies: []
    };
    const { error } = await supabase.from("posts").insert(post);
    if (error) throw error;
    await loadPosts();
    form.reset();
    charCount.textContent = "0";
    clearPreview();
    setFormMessage("世界中に公開しました。", false);
  } catch (error) {
    setFormMessage(supabaseSetupMessage(error), true);
  } finally {
    submitButton.disabled = false;
  }
});

feedList.addEventListener("submit", async (event) => {
  const replyForm = event.target.closest('form[data-action="reply"]');
  if (!replyForm) return;
  event.preventDefault();
  const input = replyForm.querySelector(".reply-input");
  const text = input.value.trim();
  const post = posts.find((item) => item.id === replyForm.dataset.id);
  if (!text || !post) return;

  const replyButton = replyForm.querySelector(".reply-submit");
  replyButton.disabled = true;
  const replies = [...(post.replies || []), {
    id: createId(),
    text,
    author_name: profile.name,
    createdAt: Date.now()
  }];
  try {
    const { error } = await supabase.from("posts").update({ replies }).eq("id", post.id);
    if (error) throw error;
    await loadPosts();
  } catch (error) {
    setStorageError(error.message || "返信を保存できませんでした。");
    replyButton.disabled = false;
  }
});

feedList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const post = posts.find((item) => item.id === button.dataset.id);
  if (!post) return;

  try {
    if (button.dataset.action === "like") {
      const liked = !post.liked;
      const likes = Math.max(0, (post.likes || 0) + (liked ? 1 : -1));
      const { error } = await supabase.from("posts").update({ liked, likes }).eq("id", post.id);
      if (error) throw error;
    } else if (button.dataset.action === "delete") {
      if (!window.confirm("この投稿を削除しますか？")) return;
      const { error } = await supabase.from("posts").delete().eq("id", post.id);
      if (error) throw error;
    }
    await loadPosts();
  } catch (error) {
    setStorageError(error.message || "変更を保存できませんでした。");
  }
});

async function initialize() {
  if (!supabase) {
    setStorageError("Supabaseライブラリを読み込めませんでした。インターネット接続を確認してください。");
    submitButton.disabled = true;
    return;
  }
  try {
    await loadProfile();
    await loadPosts();
    renderProfile();
    setStorageError("");
  } catch (error) {
    setStorageError(supabaseSetupMessage(error));
    submitButton.disabled = true;
  }

  supabase.channel("mori-posts")
    .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, () => loadPosts().catch(console.error))
    .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => {
      loadProfile().then(renderProfile).catch(console.error);
    })
    .subscribe();
}

initialize();
