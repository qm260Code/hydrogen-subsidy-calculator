import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://wdlrcdawbkpjryivmpcr.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_oXDGn_9SIdKnkUcmsFQKnw_pEuzyK4T";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

const elements = {
  authRoot: document.getElementById("auth-root"),
  authLoading: document.getElementById("auth-loading"),
  loginForm: document.getElementById("login-form"),
  loginMessage: document.getElementById("login-message"),
  passwordForm: document.getElementById("password-form"),
  passwordMessage: document.getElementById("password-message"),
  accountControls: document.getElementById("account-controls"),
  accountName: document.getElementById("account-name"),
  openAdmin: document.getElementById("open-admin"),
  logoutButton: document.getElementById("logout-button"),
  adminPanel: document.getElementById("admin-panel"),
  createUserForm: document.getElementById("create-user-form"),
  adminMessage: document.getElementById("admin-message"),
  adminUserList: document.getElementById("admin-user-list"),
  refreshUsers: document.getElementById("refresh-users")
};

let currentProfile = null;

function setMessage(element, message, kind = "error") {
  element.textContent = message || "";
  element.dataset.kind = message ? kind : "";
}

function setFormBusy(form, busy) {
  [...form.elements].forEach((control) => { control.disabled = busy; });
  form.setAttribute("aria-busy", String(busy));
}

function showLogin(message = "", kind = "error") {
  currentProfile = null;
  document.body.classList.remove("auth-ready");
  document.body.classList.add("auth-pending");
  elements.authRoot.hidden = false;
  elements.authLoading.hidden = true;
  elements.passwordForm.hidden = true;
  elements.loginForm.hidden = false;
  elements.accountControls.hidden = true;
  elements.openAdmin.hidden = true;
  closeAdminPanel();
  setMessage(elements.loginMessage, message, kind);
}

function showPasswordChange(profile) {
  currentProfile = profile;
  document.body.classList.remove("auth-ready");
  document.body.classList.add("auth-pending");
  elements.authRoot.hidden = false;
  elements.authLoading.hidden = true;
  elements.loginForm.hidden = true;
  elements.passwordForm.hidden = false;
  elements.passwordForm.reset();
  setMessage(elements.passwordMessage, "");
  document.getElementById("new-password").focus();
}

function unlockApplication(profile) {
  currentProfile = profile;
  document.body.classList.remove("auth-pending");
  document.body.classList.add("auth-ready");
  elements.authRoot.hidden = true;
  elements.accountControls.hidden = false;
  elements.accountName.textContent = `${profile.full_name} · ${profile.email}`;
  elements.openAdmin.hidden = profile.role !== "admin";
}

async function loadAuthorizedProfile() {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    showLogin("登录已过期，请重新登录");
    return;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id,email,full_name,department,role,active,must_change_password")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.active) {
    await supabase.auth.signOut();
    showLogin("该邮箱尚未获得管理员授权，请联系管理员录入人员信息");
    return;
  }

  if (profile.must_change_password || userData.user.app_metadata?.must_change_password) {
    showPasswordChange(profile);
    return;
  }

  unlockApplication(profile);
}

async function invokeAdminFunction(body) {
  const { data, error } = await supabase.functions.invoke("admin-users", { body });
  if (!error) return data;

  let message = error.message || "请求失败";
  if (error.context && typeof error.context.json === "function") {
    try {
      const payload = await error.context.json();
      if (payload?.error) message = payload.error;
    } catch (_) {
      // Keep the SDK error when the response body is not JSON.
    }
  }
  throw new Error(message);
}

function closeAdminPanel() {
  if (!elements.adminPanel) return;
  elements.adminPanel.hidden = true;
  if (document.body.classList.contains("auth-ready")) document.body.style.overflow = "";
}

function appendUserDetail(container, label, value) {
  const wrapper = document.createElement("div");
  const labelElement = document.createElement("span");
  const valueElement = document.createElement("strong");
  labelElement.textContent = label;
  valueElement.textContent = value || "—";
  wrapper.append(labelElement, valueElement);
  container.append(wrapper);
}

function renderUsers(users) {
  elements.adminUserList.replaceChildren();
  if (!users.length) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = "暂无已录入人员。";
    elements.adminUserList.append(empty);
    return;
  }

  users.forEach((user) => {
    const item = document.createElement("article");
    item.className = "admin-user-item";
    appendUserDetail(item, "姓名", user.full_name);
    appendUserDetail(item, "邮箱", user.email);
    appendUserDetail(item, "部门", user.department);
    appendUserDetail(item, "角色", user.role === "admin" ? "管理员" : "用户");
    appendUserDetail(item, "状态", user.active ? (user.must_change_password ? "待首次改密" : "正常") : "已停用");
    if (user.role !== "admin") {
      const actions = document.createElement("div");
      actions.className = "admin-user-actions";
      const deleteButton = document.createElement("button");
      deleteButton.className = "admin-user-delete";
      deleteButton.type = "button";
      deleteButton.textContent = "删除人员";
      deleteButton.dataset.deleteUser = user.id;
      deleteButton.dataset.userName = user.full_name;
      deleteButton.dataset.userEmail = user.email;
      actions.append(deleteButton);
      item.append(actions);
    }
    elements.adminUserList.append(item);
  });
}

async function loadUsers() {
  elements.adminUserList.setAttribute("aria-busy", "true");
  elements.adminUserList.textContent = "正在加载人员列表…";
  try {
    const payload = await invokeAdminFunction({ action: "list_users" });
    renderUsers(payload.users || []);
  } catch (error) {
    elements.adminUserList.textContent = error.message;
  } finally {
    elements.adminUserList.setAttribute("aria-busy", "false");
  }
}

elements.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!elements.loginForm.reportValidity()) return;
  const formData = new FormData(elements.loginForm);
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  setFormBusy(elements.loginForm, true);
  setMessage(elements.loginMessage, "");

  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await loadAuthorizedProfile();
  } catch (_) {
    setMessage(elements.loginMessage, "邮箱或密码错误，或账号尚未获得授权");
  } finally {
    setFormBusy(elements.loginForm, false);
  }
});

elements.passwordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!elements.passwordForm.reportValidity()) return;
  const formData = new FormData(elements.passwordForm);
  const password = String(formData.get("password") || "");
  const confirmPassword = String(formData.get("confirm_password") || "");
  if (password !== confirmPassword) {
    setMessage(elements.passwordMessage, "两次输入的密码不一致");
    return;
  }

  setFormBusy(elements.passwordForm, true);
  setMessage(elements.passwordMessage, "");
  try {
    await invokeAdminFunction({ action: "change_password", password });
    await supabase.auth.signOut();
    showLogin("密码修改成功，请使用新密码重新登录", "success");
  } catch (error) {
    setMessage(elements.passwordMessage, error.message);
  } finally {
    setFormBusy(elements.passwordForm, false);
  }
});

elements.logoutButton.addEventListener("click", async () => {
  await supabase.auth.signOut();
  showLogin("已退出登录", "success");
});

elements.openAdmin.addEventListener("click", async () => {
  if (currentProfile?.role !== "admin") return;
  elements.adminPanel.hidden = false;
  document.body.style.overflow = "hidden";
  setMessage(elements.adminMessage, "");
  await loadUsers();
  document.getElementById("person-name").focus();
});

elements.adminPanel.addEventListener("click", (event) => {
  if (event.target.closest("[data-close-admin]")) closeAdminPanel();
});

elements.refreshUsers.addEventListener("click", loadUsers);

elements.adminUserList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete-user]");
  if (!button || currentProfile?.role !== "admin") return;

  const userId = button.dataset.deleteUser;
  const userName = button.dataset.userName || "该人员";
  const userEmail = button.dataset.userEmail || "";
  if (!window.confirm(`确认删除 ${userName}（${userEmail}）吗？\n删除后该邮箱将无法登录。`)) return;

  button.disabled = true;
  setMessage(elements.adminMessage, "");
  try {
    await invokeAdminFunction({ action: "delete_user", user_id: userId });
    setMessage(elements.adminMessage, `${userName} 已删除`, "success");
    await loadUsers();
  } catch (error) {
    setMessage(elements.adminMessage, error.message);
    button.disabled = false;
  }
});

elements.createUserForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!elements.createUserForm.reportValidity()) return;
  const formData = new FormData(elements.createUserForm);
  setFormBusy(elements.createUserForm, true);
  setMessage(elements.adminMessage, "");

  try {
    await invokeAdminFunction({
      action: "create_user",
      full_name: String(formData.get("full_name") || "").trim(),
      email: String(formData.get("email") || "").trim().toLowerCase(),
      department: String(formData.get("department") || "").trim()
    });
    elements.createUserForm.reset();
    setMessage(elements.adminMessage, "人员已录入，初始密码为 666666", "success");
    await loadUsers();
  } catch (error) {
    setMessage(elements.adminMessage, error.message);
  } finally {
    setFormBusy(elements.createUserForm, false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.adminPanel.hidden) closeAdminPanel();
});

supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT" && !elements.loginForm.hidden) showLogin();
});

const { data: sessionData } = await supabase.auth.getSession();
if (sessionData.session) await loadAuthorizedProfile();
else showLogin();
