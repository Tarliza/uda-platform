import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { totp } from "../../scripts/governance/totp.mjs";
const origin = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (process.env.UDA_DISPOSABLE_SUPABASE_AUTH !== "1" || !process.env.UDA_LOCAL_SERVICE_KEY ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin || "")) {
  throw new Error("Staff acceptance requires disposable loopback Supabase");
}
const service = process.env.UDA_LOCAL_SERVICE_KEY;
const db = process.env.UDA_LOCAL_SUPABASE_DB_URL || "postgres://postgres:postgres@127.0.0.1:54322/postgres";
if (!/^postgres:\/\/postgres:postgres@127\.0\.0\.1:\d+\/postgres$/.test(db)) {
  throw new Error("Staff acceptance requires a loopback database URL");
}
function sql(statement) {
  return execFileSync("psql", ["-X", "-At", "-v", "ON_ERROR_STOP=1", db, "-c", statement], {encoding:"utf8"}).trim();
}
async function account(label, staff) {
  const email = label + "@example.test", password = randomBytes(20).toString("hex");
  const response = await fetch(origin + "/auth/v1/admin/users", {
    method:"POST", headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},
    body:JSON.stringify({email,password,email_confirm:true})
  });
  expect(response.status).toBe(200);
  const user = await response.json();
  expect(user.id).toMatch(/^[0-9a-f-]{36}$/i);
  sql(`INSERT INTO public.member_profiles(user_id,username,is_minor,account_status) VALUES ('${user.id}','${label}',false,'active');
       INSERT INTO private.member_identity(user_id,legal_name,date_of_birth,adult_verified_at,identity_verified_at) VALUES ('${user.id}','Synthetic Browser User','1980-01-01',now(),now());
       ${staff ? "INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES ('"+user.id+"','leadership_admin','global');" : ""}`);
  return {email,password,id:user.id};
}
async function login(page, user) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page).toHaveURL(/\/member\/?$/);
  await page.goto("/staff");
  await expect(page.getByText(/Privileged staff tools need two-factor verification/)).toBeVisible();
}
async function verify(page) {
  await page.getByRole("link",{name:"Verify now"}).click();
  await page.getByRole("button",{name:"Set up authenticator"}).click();
  const secret = await page.locator("main code").textContent();
  expect(Boolean(secret && /^[A-Z2-7]+=*$/i.test(secret))).toBe(true);
  if (Date.now() % 30000 > 25000) await new Promise(r=>setTimeout(r, 5500));
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button",{name:"Verify",exact:true}).click();
  await expect(page).toHaveURL(/\/staff\/?$/, {timeout:20000});
}
test("real staff browsers approve an exact change independently; ordinary learner is refused", async ({browser}) => {
  test.setTimeout(120000);
  const a=await account("browser_admin_a",true), b=await account("browser_admin_b",true), learner=await account("browser_learner",false);
  const ca=await browser.newContext(), cb=await browser.newContext(), cl=await browser.newContext({viewport:{width:320,height:700}});
  try {
    const pa=await ca.newPage(), pb=await cb.newPage(), pl=await cl.newPage();
    await login(pa,a); await verify(pa);
    await expect(pa.getByRole("heading",{name:"UDA staff dashboard"})).toBeVisible();
    await login(pb,b); await verify(pb);
    await expect(pb.getByRole("heading",{name:"UDA staff dashboard"})).toBeVisible();
    const form=pa.locator("form").filter({has:pa.getByRole("button",{name:"Request approval"})});
    await form.getByLabel("Action").selectOption("feature_flag_change");
    await form.getByLabel("Exact target").fill("appeals:true");
    await form.getByRole("button",{name:"Request approval"}).click();
    await expect(pa.getByRole("status").filter({hasText:"Approval requested"})).toBeVisible();
    const ownApproval=sql(`SELECT id FROM private.uda_trusted_approvals WHERE requested_by='${a.id}' AND action_key='feature_flag_change' AND target_id='appeals:true' AND consumed_at IS NULL`);
    expect(ownApproval).toMatch(/^[a-f0-9-]{36}$/i);
    const row=pa.getByRole("row").filter({has:pa.getByText(ownApproval,{exact:true})});
    await expect(row).toHaveCount(1);
    await expect(row.getByRole("button",{name:"Approve",exact:true})).toHaveCount(0);
    const approval=(await row.locator("code").first().textContent()).trim();
    expect(approval).toMatch(/^[a-f0-9-]{36}$/i);
    await pb.reload();
    await pb.getByRole("row").filter({hasText:approval}).getByRole("button",{name:"Approve",exact:true}).click();
    await expect(pb.getByRole("status").filter({hasText:"Approval granted"})).toBeVisible();
    await pa.reload();
    await pa.getByText("Change a feature flag",{exact:true}).click();
    const change=pa.locator("form").filter({has:pa.getByRole("button",{name:"Apply change"})});
    await change.getByLabel("Flag",{exact:true}).fill("appeals");
    await change.getByLabel("Enabled (true or false)").fill("true");
    await change.getByLabel("Approval ID").fill(approval);
    await change.getByRole("button",{name:"Apply change"}).click();
    await expect(pa.getByRole("status").filter({hasText:"Feature flag updated"})).toBeVisible();
    expect(sql("SELECT enabled FROM private.uda_feature_flags WHERE flag_key='appeals'")).toBe("t");
    await login(pl,learner); await verify(pl);
    await expect(pl.getByText(/You are not authorized to use staff tools/)).toBeVisible();
    await expect(pl.getByRole("heading",{name:"UDA staff dashboard"})).toHaveCount(0);
    await pa.goto("/staff");
    await pa.getByText("Suspend, restrict or reactivate an account").click();
    const statusForm=pa.locator("form").filter({has:pa.getByRole("button",{name:"Apply status"})});
    await statusForm.getByLabel("Member ID").fill(learner.id);
    await statusForm.getByLabel("New status").selectOption("suspended");
    await statusForm.getByLabel(/Recorded reason/).fill("Synthetic browser suspension test for session revocation");
    await statusForm.getByRole("button",{name:"Apply status"}).click();
    await expect(pa.getByRole("status").filter({hasText:"Account status updated"})).toBeVisible();
    await pl.goto("/member");
    await expect(pl).toHaveURL(/\/sign-in\/?$/);
    await expect(pl.getByRole("button",{name:"Sign in",exact:true})).toBeVisible();
  } finally { await ca.close(); await cb.close(); await cl.close(); }
});
