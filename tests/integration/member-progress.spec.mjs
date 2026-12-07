import {test,expect} from "@playwright/test";
import {randomBytes} from "node:crypto";
import {execFileSync} from "node:child_process";

const api="http://127.0.0.1:54321";
const key=process.env.UDA_LOCAL_ANON_KEY;
if(process.env.UDA_DISPOSABLE_SUPABASE_BROWSER!=="1" || !key) {
  throw new Error("Browser acceptance requires explicitly isolated Supabase Auth credentials");
}
function psql(sql) {
  execFileSync("psql",["-X","-v","ON_ERROR_STOP=1",
    "postgres://postgres:postgres@127.0.0.1:54322/postgres","-c",sql],
    {stdio:"pipe"});
}
async function makeMember(label, status, isMinor=false, verifiedAdult=status==="active"&&!isMinor) {
  const email=label+"@example.test";
  const password=randomBytes(20).toString("hex");
  const res=await fetch(api+"/auth/v1/signup",{
    method:"POST",signal:AbortSignal.timeout(10000),
    headers:{apikey:key,"Content-Type":"application/json"},
    body:JSON.stringify({email,password}),
  });
  expect(res.status).toBe(200);
  const body=await res.json();
  expect(body.user?.id).toMatch(/^[a-f0-9-]{36}$/i);
  const username=label.replaceAll("-","_");
  expect(username).toMatch(/^[a-z][a-z0-9_]{2,29}$/);
  // Trusted fixture setup ONLY: no public registration or prod admin path.
  psql("INSERT INTO public.member_profiles(user_id,username,account_status,is_minor) "+
    "VALUES ('"+body.user.id+"','"+username+"','"+status+"',"+isMinor+")");
  if(verifiedAdult) {
    psql("INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at) "+
      "VALUES ('"+body.user.id+"','1980-01-01',now(),now())");
  }
  return {id:body.user.id,email,password};
}
async function login(page,user) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page).toHaveURL(/\/member\/?$/, {timeout:15000});
}
async function logout(page) {
  await page.getByRole("button",{name:"Sign out"}).click();
  await expect(page).toHaveURL(/\/sign-in\/?$/);
}

test("actual Next.js sign-in, server-action saves, reload, access separation and sign-out",async({browser})=>{
  test.setTimeout(90000);
  const a=await makeMember("browser_alex","active");
  const b=await makeMember("browser_bella","active");
  const p=await makeMember("browser_pending","pending");
  const m=await makeMember("browser_minor","active",true);
  const u=await makeMember("browser_unverified","active",false,false);
  const context=await browser.newContext({viewport:{width:320,height:700}});
  const page=await context.newPage();

  await login(page,a);
  await expect(page.getByRole("heading",{name:"Your saved learning progress"})).toBeVisible();
  const lessonLinks=page.getByRole("link",{name:"Open this lesson"});
  await expect(lessonLinks).toHaveCount(12);
  await lessonLinks.first().click();
  await expect(page).toHaveURL(/\/learn\/web-development\/guide\/?$/);
  await page.goto("/learn/web-development/course");
  await expect(page.getByRole("link",{name:"open their member workspace"})).toBeVisible();
  await page.getByRole("link",{name:"open their member workspace"}).click();
  await expect(page).toHaveURL(/\/member\/?$/);
  const course=page.getByRole("region",{name:"Web Development Foundations"}); // course section is labelled by its heading
  await expect(page.getByText("0 of 4 units")).toHaveCount(0);
  const first=page.locator('li').filter({has:page.getByText("Unit 1 — Start from zero",{exact:true})}).first();
  await expect(first.getByText("Saved: Not started",{exact:true})).toBeVisible();
  await first.getByRole("button",{name:"Mark in progress"}).click();
  await expect(first.getByText("Saved: In progress",{exact:true})).toBeVisible();
  await page.reload();
  await expect(first.getByText("Saved: In progress",{exact:true})).toBeVisible();
  await first.getByRole("button",{name:"Mark completed"}).click();
  await expect(first.getByText("Saved: Completed (self-recorded)",{exact:true})).toBeVisible();
  await page.reload();
  await expect(first.getByText("Saved: Completed (self-recorded)",{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await logout(page);

  // A different active adult can sign in but sees none of Alex's progress.
  await login(page,b);
  await expect(page.getByText("Signed in as browser_bella")).toBeVisible();
  const bFirst=page.locator('li').filter({has:page.getByText("Unit 1 — Start from zero",{exact:true})}).first();
  await expect(bFirst.getByText("Saved: Not started",{exact:true})).toBeVisible();
  await logout(page);

  // Pending account never gains progress workspace.
  await login(page,p);
  await expect(page.getByRole("heading",{name:"Account access is not enabled"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Your saved learning progress"})).toHaveCount(0);
  await logout(page);

  // Even if an unsafe fixture sets minor status active, child progress remains closed.
  await login(page,m);
  await expect(page.getByText("Account-saved progress is unavailable for younger members",{exact:false})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Your saved learning progress"})).toHaveCount(0);
  await logout(page);

  await login(page,u);
  await expect(page.getByText("Account-saved learning is available only to currently verified adults.",{exact:false})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Your saved learning progress"})).toHaveCount(0);
  await logout(page);
  await context.close();
});
