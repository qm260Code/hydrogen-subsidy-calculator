import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type User } from "npm:@supabase/supabase-js@2.112.2";

const DEFAULT_USER_PASSWORD = "666666";
const ALLOWED_ORIGINS = new Set([
  "https://qm260code.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
]);

type JsonRecord = Record<string, unknown>;

function corsHeaders(request: Request) {
  const origin = request.headers.get("origin") ?? "";
  const allowedOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://qm260code.github.io";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}

function json(request: Request, status: number, payload: JsonRecord) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders(request), "Content-Type": "application/json; charset=utf-8" }
  });
}

function normalizeEmail(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function validateNewPassword(value: unknown) {
  const password = String(value ?? "");
  if (password === DEFAULT_USER_PASSWORD) return "新密码不能继续使用初始密码";
  if (password.length < 10) return "新密码至少需要10个字符";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return "新密码必须同时包含大写字母、小写字母和数字";
  }
  return "";
}

function isAdmin(user: User) {
  return user.app_metadata?.role === "admin";
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(request) });
  }

  if (request.method !== "POST") {
    return json(request, 405, { error: "仅支持POST请求" });
  }

  const origin = request.headers.get("origin") ?? "";
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return json(request, 403, { error: "不允许的请求来源" });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !token) {
    return json(request, 401, { error: "登录状态无效" });
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authHeader } }
  });
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  const currentUser = authData.user;
  if (authError || !currentUser) {
    return json(request, 401, { error: "登录已过期，请重新登录" });
  }

  let body: JsonRecord;
  try {
    body = await request.json();
  } catch {
    return json(request, 400, { error: "请求内容不是有效JSON" });
  }

  const action = String(body.action ?? "");

  if (action === "change_password") {
    const passwordError = validateNewPassword(body.password);
    if (passwordError) return json(request, 400, { error: passwordError });

    const nextAppMetadata = { ...currentUser.app_metadata, must_change_password: false };
    const { error: updateAuthError } = await adminClient.auth.admin.updateUserById(currentUser.id, {
      password: String(body.password),
      app_metadata: nextAppMetadata
    });
    if (updateAuthError) return json(request, 400, { error: updateAuthError.message });

    const { error: updateProfileError } = await adminClient
      .from("profiles")
      .update({ must_change_password: false, updated_at: new Date().toISOString() })
      .eq("id", currentUser.id);
    if (updateProfileError) return json(request, 500, { error: "密码已修改，但人员状态更新失败，请联系管理员" });

    return json(request, 200, { ok: true });
  }

  if (!isAdmin(currentUser)) {
    return json(request, 403, { error: "只有管理员可以执行此操作" });
  }

  if (action === "list_users") {
    const { data, error } = await adminClient
      .from("profiles")
      .select("id,email,full_name,department,role,active,must_change_password,created_at")
      .order("created_at", { ascending: false });
    if (error) return json(request, 500, { error: error.message });
    return json(request, 200, { users: data ?? [] });
  }

  if (action === "delete_user") {
    const targetUserId = String(body.user_id ?? "").trim();
    if (!isUuid(targetUserId)) return json(request, 400, { error: "人员ID无效" });
    if (targetUserId === currentUser.id) return json(request, 400, { error: "管理员不能删除自己的账号" });

    const { data: targetProfile, error: targetError } = await adminClient
      .from("profiles")
      .select("id,email,full_name,role")
      .eq("id", targetUserId)
      .maybeSingle();
    if (targetError) return json(request, 500, { error: "无法读取目标人员信息" });
    if (!targetProfile) return json(request, 404, { error: "该人员不存在或已被删除" });
    if (targetProfile.role === "admin") return json(request, 400, { error: "不能删除管理员账号" });

    const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetUserId);
    if (deleteError) return json(request, 500, { error: "删除登录账号失败，请稍后重试" });

    return json(request, 200, {
      deleted_user: {
        id: targetProfile.id,
        email: targetProfile.email,
        full_name: targetProfile.full_name
      }
    });
  }

  if (action === "repair_user") {
    const targetUserId = String(body.user_id ?? "").trim();
    const email = normalizeEmail(body.email);
    const fullName = String(body.full_name ?? "").trim();
    const department = String(body.department ?? "").trim();

    if (!isUuid(targetUserId)) return json(request, 400, { error: "人员ID无效" });
    if (!isEmail(email)) return json(request, 400, { error: "请输入有效邮箱" });
    if (!fullName || fullName.length > 100) return json(request, 400, { error: "姓名长度应为1至100个字符" });
    if (department.length > 100) return json(request, 400, { error: "部门长度不能超过100个字符" });
    if (targetUserId === currentUser.id) return json(request, 400, { error: "不能通过此功能修改管理员账号" });

    const { data: existingProfile, error: existingProfileError } = await adminClient
      .from("profiles")
      .select("id")
      .eq("id", targetUserId)
      .maybeSingle();
    if (existingProfileError) return json(request, 500, { error: "无法检查人员档案" });
    if (existingProfile) return json(request, 400, { error: "该账号已具备人员档案，无需修复" });

    const { data: targetAuth, error: targetAuthError } = await adminClient.auth.admin.getUserById(targetUserId);
    const targetUser = targetAuth.user;
    if (targetAuthError || !targetUser) return json(request, 404, { error: "找不到待修复的登录账号" });
    if (normalizeEmail(targetUser.email) !== email) return json(request, 400, { error: "邮箱与登录账号不匹配" });
    if (targetUser.app_metadata?.role === "admin") return json(request, 400, { error: "不能通过此功能修改管理员账号" });

    const { error: insertProfileError } = await adminClient.from("profiles").insert({
      id: targetUserId,
      email,
      full_name: fullName,
      department: department || null,
      role: "user",
      active: true,
      must_change_password: true,
      created_by: currentUser.id
    });
    if (insertProfileError) return json(request, 500, { error: "人员档案修复失败" });

    const { error: updateAuthError } = await adminClient.auth.admin.updateUserById(targetUserId, {
      password: DEFAULT_USER_PASSWORD,
      email_confirm: true,
      app_metadata: { ...targetUser.app_metadata, role: "user", must_change_password: true },
      user_metadata: { ...targetUser.user_metadata, full_name: fullName, department }
    });
    if (updateAuthError) {
      await adminClient.from("profiles").delete().eq("id", targetUserId);
      return json(request, 500, { error: "登录账号修复失败，人员档案已回滚" });
    }

    return json(request, 200, {
      repaired_user: {
        id: targetUserId,
        email,
        full_name: fullName,
        department: department || null,
        role: "user",
        active: true,
        must_change_password: true
      }
    });
  }

  if (action === "create_user") {
    const email = normalizeEmail(body.email);
    const fullName = String(body.full_name ?? "").trim();
    const department = String(body.department ?? "").trim();

    if (!isEmail(email)) return json(request, 400, { error: "请输入有效邮箱" });
    if (!fullName || fullName.length > 100) return json(request, 400, { error: "姓名长度应为1至100个字符" });
    if (department.length > 100) return json(request, 400, { error: "部门长度不能超过100个字符" });

    const { data: created, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password: DEFAULT_USER_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: fullName, department },
      app_metadata: { role: "user", must_change_password: true }
    });
    if (createError || !created.user) {
      const message = createError?.message.toLowerCase().includes("already")
        ? "该邮箱已存在"
        : createError?.message ?? "无法创建账号";
      return json(request, 400, { error: message });
    }

    const { error: profileError } = await adminClient.from("profiles").insert({
      id: created.user.id,
      email,
      full_name: fullName,
      department: department || null,
      role: "user",
      active: true,
      must_change_password: true,
      created_by: currentUser.id
    });

    if (profileError) {
      await adminClient.auth.admin.deleteUser(created.user.id);
      return json(request, 500, { error: "人员记录创建失败，账号已回滚" });
    }

    return json(request, 201, {
      user: {
        id: created.user.id,
        email,
        full_name: fullName,
        department: department || null,
        role: "user",
        active: true,
        must_change_password: true
      }
    });
  }

  return json(request, 400, { error: "未知操作" });
});
