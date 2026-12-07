import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";

if (process.env.UDA_DISPOSABLE_PROJECT_BROWSER !== "1" ||
    !process.env.UDA_LOCAL_ANON_KEY) {
  throw new Error("Project browser tests require explicit local-only Supabase fixture");
}
const api = "http://127.0.0.1:54321";
const key = process.env.UDA_LOCAL_ANON_KEY;
function sql(statement) {
  execFileSync("psql", ["-X", "-v", "ON_ERROR_STOP=1",
    "postgres://postgres:postgres@127.0.0.1:54322/postgres", "-c", statement],
    { stdio: "pipe" });
}
async function makeUser(label,status,isMinor=false,verifiedAdult=status==="active"&&!isMinor) {
  const email = label+"@example.test";
  const password = randomBytes(20).toString("hex");
  const response = await fetch(api+"/auth/v1/signup", {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  expect(response.status).toBe(200);
  const { user } = await response.json();
  expect(user.id).toMatch(/^[a-f0-9-]{36}$/i);
  sql("INSERT INTO public.member_profiles(user_id,username,account_status,is_minor) VALUES (" +
    "'"+user.id+"','"+label+"','"+status+"',"+isMinor+")");
  if(verifiedAdult) {
    sql("INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at) VALUES ("+
      "'"+user.id+"','1980-01-01',now(),now())");
  }
  return { id: user.id,email,password };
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
test("active adult submits first text project, persists, isolated and denied for pending/minor",async({browser})=>{
  test.setTimeout(180000);
  const alice=await makeUser("project_alex","active");
  const bob=await makeUser("project_bella","active");
  const mentor=await makeUser("project_mentor","active");
  const operator=await makeUser("project_operator","active");
  const pending=await makeUser("project_pending","pending");
  const minor=await makeUser("project_minor","active",true);
  const unverified=await makeUser("project_unverified","active",false,false);
  const context=await browser.newContext({viewport:{width:320,height:700}});
  const page=await context.newPage();

  await login(page,alice);
  await expect(page.getByRole("heading",{name:"Submit your first practical project"})).toBeVisible();
  await page.getByLabel("Learning pathway").selectOption("web-development");
  await page.getByLabel("Your project explanation and evidence").fill(
    "I built a simple HTML page with a heading, paragraph and button. I tested it on a narrow viewport and verified the button responds to clicks."
  );
  await page.getByRole("button",{name:"Submit project evidence"}).click();
  await expect(page.getByRole("status").filter({hasText:"Your evidence was saved"})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading",{name:"first web page"})).toBeVisible();
  await expect(page.getByText("attempt 1")).toBeVisible();
  // High-confidence credential patterns must fail before reaching Storage.
  await page.getByLabel("Text file").setInputFiles({
    name:"accidental-secret.txt",mimeType:"text/plain",
    buffer:Buffer.from("-----BEGIN PRIVATE KEY-----\\nNever upload this information\\n"),
  });
  await page.getByRole("button",{name:"Upload private text file"}).click();
  await expect(page.getByRole("status").filter({hasText:"Remove private keys and credentials"})).toBeVisible();
  const fileContents="UDA private evidence text file. Verified owner-only upload and mentor-only download.";
  await page.getByLabel("Text file").setInputFiles({
    name:"project-evidence.txt",mimeType:"text/plain",buffer:Buffer.from(fileContents),
  });
  await page.getByRole("button",{name:"Upload private text file"}).click();
  await expect(page.getByRole("link",{name:"Download text evidence"}).first()).toBeVisible({timeout:15000});
  const privateHref=await page.getByRole("link",{name:"Download text evidence"}).first().getAttribute("href");
  expect(privateHref?.startsWith("/member/evidence/")).toBe(true);
  const ownedDownload=await context.request.get(privateHref);
  expect(ownedDownload.status()).toBe(200);
  expect(await ownedDownload.text()).toBe(fileContents);
  await expect(page.getByRole("button",{name:"Request human review"})).toBeVisible();
  await page.getByLabel("Reason for requesting removal").fill(
    "Please review removing my test evidence after confirming retention and appeals obligations."
  );
  await page.getByRole("button",{name:"Request human review"}).click();
  await expect(page.getByText("Removal request pending human review.",{exact:false}))
    .toBeVisible({timeout:15000});
  // A removal request must not silently delete or hide the owner's file.
  expect((await context.request.get(privateHref)).status()).toBe(200);
  await logout(page);

  // Trusted disposable fixture assigns the reviewer; browsers cannot assign roles.
  const submissionId=execFileSync("psql",["-X","-At","-v","ON_ERROR_STOP=1",
    "postgres://postgres:postgres@127.0.0.1:54322/postgres","-c",
    "SELECT id FROM public.learner_project_submissions WHERE learner_id='"+alice.id+"' AND project_key='first-web-page'"],
    {encoding:"utf8"}).trim();
  expect(submissionId).toMatch(/^[a-f0-9-]{36}$/i);
  // Trusted local DB fixture grants the verified_mentor role. Browser forms
  // cannot grant or assign it, and the assignment trigger checks it again.
  sql("INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES ('"+
    mentor.id+"','verified_mentor','global')");
  // Role provisioning is trusted and deliberately outside the browser.
  sql("INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES ('"+
    operator.id+"','leadership_admin','global')");
  await login(page,operator);
  await expect(page.getByRole("heading",{name:"Trusted mentor review operations"})).toBeVisible();
  await page.getByLabel("Exact project submission ID").fill(submissionId);
  await page.getByLabel("Verified mentor account ID").fill(mentor.id);
  await page.getByLabel("Decision", {exact:true}).selectOption("assigned");
  await page.getByLabel("Independently authorized decision reference").fill("UDA-APPROVAL-000001");
  await page.getByLabel("Vetting, conflict check and decision reason").fill(
    "Disposable staff fixture confirms mentor vetting and no conflict of interest."
  );
  await page.getByRole("button",{name:"Record audited mentor decision"}).click();
  await expect(page.getByRole("status").filter({hasText:"Mentor assignment recorded"})).toBeVisible();
  await logout(page);
  await login(page,mentor);
  await expect(page.getByRole("heading",{name:"Projects assigned to you"})).toBeVisible();
  await expect(page.getByText("I built a simple HTML page",{exact:false})).toBeVisible();
  await expect(page.getByRole("link",{name:"Download text evidence"}).first()).toBeVisible();
  const mentorDownload=await context.request.get(privateHref);
  expect(mentorDownload.status()).toBe(200);
  await page.getByLabel("Constructive revision guidance").fill(
    "Please explain the button interaction in more detail and describe a second test you performed."
  );
  await page.getByRole("button",{name:"Request revisions"}).click();
  await expect(page.getByRole("status").filter({hasText:"Revision guidance saved"})).toBeVisible();
  // A mentor may record the practical rubric, but cannot decide competence.
  await page.locator('input[name="correctness"][value="yes"]').check();
  await page.locator('input[name="explanation"][value="no"]').check();
  await page.locator('input[name="testing"][value="no"]').check();
  await page.locator('input[name="accessibility"][value="yes"]').check();
  await page.getByLabel("Evidence observations").fill(
    "The first attempt has a working button, but the learner needs to explain its logic and provide repeatable keyboard test evidence."
  );
  await page.getByRole("button",{name:"Save rubric for independent verification"}).click();
  await expect(page.getByText("Evidence rubric recorded for independent verification.")).toBeVisible({timeout:15000});
  await logout(page);
  // Distinct authorized staff member checks actual evidence and rubric.
  await login(page,operator);
  await expect(page.getByRole("heading",{name:"Trusted mentor review operations"})).toBeVisible();
  const operatorPanel=await page.locator('section[aria-label="Restricted UDA mentor operations"]').innerText();
  for(const denial of [
    "Independent review evidence is temporarily unavailable.",
    "No project rubrics are awaiting independent review.",
    "Unable to verify review queue status.",
    "Project evidence is temporarily unavailable.",
  ]) expect(operatorPanel).not.toContain(denial);
  await expect(page.getByRole("heading",{name:"Independent project verification queue"})).toBeVisible();
  await expect(page.getByText("The first attempt has a working button",{exact:false})).toBeVisible();
  await expect(page.getByText("One or more practical rubric criteria are unmet.")).toBeVisible();
  await expect(page.getByLabel("Evidence decision").locator('option[value="evidence_sufficient"]')).toBeDisabled();
  await page.getByLabel("Evidence decision").selectOption("further_work_required");
  await page.getByLabel("Existing independent approval reference").fill("UDA-VERIFICATION-000001");
  await page.getByLabel("Rationale tied to observed evidence").fill(
    "Further work is required because the first attempt lacks a full explanation and repeatable keyboard testing evidence."
  );
  await page.getByRole("button",{name:"Record independent evidence check"}).click();
  await expect(page.getByText("All accessible rubrics have an independent check.")).toBeVisible({timeout:15000});
  await logout(page);
  await login(page,alice);
  await expect(page.getByText("Further work required",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"Request independent appeal"})).toBeVisible();
  await page.getByLabel("Your reason for requesting another review").fill(
    "I would appreciate an independent reconsideration because the submitted project description includes additional keyboard testing and design notes that I believe were overlooked."
  );
  await page.getByRole("button",{name:"Request independent appeal"}).click();
  await expect(page.getByText("Your assessment appeal is awaiting independent review.",{exact:false}))
    .toBeVisible({timeout:15000});
  await expect(page.getByText("Further work required",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"Request independent appeal"})).toHaveCount(0);
  await logout(page);
  await login(page,operator);
  await expect(page.getByRole("heading",{name:"Independent assessment appeals"})).toBeVisible();
  await expect(page.getByText("I would appreciate an independent reconsideration",{exact:false})).toBeVisible();
  await logout(page);
  await login(page,alice);
  await expect(page.getByText("Please explain the button interaction",{exact:false})).toBeVisible();
  await page.getByLabel("Revised project evidence").fill(
    "I improved the HTML button interaction with keyboard focus and a visible confirmation message. I tested Enter and mouse clicks at 320px width."
  );
  await page.getByRole("button",{name:"Submit revised evidence"}).click();
  // Server-action revalidation can remove the resubmission form after a
  // successful save. Assert durable, owner-visible state rather than relying
  // on a success message inside a component that may unmount immediately.
  await expect(page.getByText("attempt 2")).toBeVisible({timeout:15000});
  await page.reload();
  await expect(page.getByText("attempt 2")).toBeVisible();
  await expect(page.getByRole("button",{name:"Submit revised evidence"})).toHaveCount(0);
  await logout(page);

  // A trusted role revocation also removes access despite an existing
  // submission-specific assignment and a still-valid login session.
  sql("UPDATE private.role_assignments SET revoked_at=now() WHERE user_id='"+
    mentor.id+"' AND role_key='verified_mentor'");
  await login(page,mentor);
  await expect(page.getByRole("heading",{name:"Projects assigned to you"})).toHaveCount(0);
  expect((await context.request.get(privateHref)).status()).toBe(404);
  await logout(page);

  // Revoking an assignment must instantly remove reviewer visibility.
  sql("UPDATE public.project_review_assignments SET revoked_at=now() WHERE submission_id='"+
    submissionId+"' AND mentor_id='"+mentor.id+"'");
  await login(page,mentor);
  await expect(page.getByRole("heading",{name:"Projects assigned to you"})).toHaveCount(0);
  await logout(page);

  await login(page,bob);
  await expect(page.getByRole("heading",{name:"Trusted mentor review operations"})).toHaveCount(0);
  await expect(page.getByText("You have no project submissions yet.")).toBeVisible();
  await logout(page);
  await login(page,pending);
  await expect(page.getByRole("heading",{name:"Submit your first practical project"})).toHaveCount(0);
  await logout(page);
  await login(page,minor);
  await expect(page.getByRole("heading",{name:"Submit your first practical project"})).toHaveCount(0);
  await logout(page);
  await login(page,unverified);
  await expect(page.getByRole("heading",{name:"Submit your first practical project"})).toHaveCount(0);
  await context.close();
});
