import {test,expect} from "@playwright/test";

test("W4 staff project board and detailed milestones remain hidden",async ({request,page})=>{
 const board=await request.get("/works/staff/projects");
 expect(board.status()).toBe(404);
 const details=await request.get("/works/staff/projects/00000000-0000-4000-8000-000000000001");
 expect(details.status()).toBe(404);
 const visit=await page.goto("/works/staff/projects");
 expect(visit?.status()).toBe(404);
 await expect(page.getByRole("heading",{name:"Restricted project board"})).toHaveCount(0);
});

test("W4 client portal is independently disabled and never exposes project data",async ({request,page})=>{
 const response=await request.get("/works/client");
 expect(response.status()).toBe(404);
 const browser=await page.goto("/works/client");
 expect(browser?.status()).toBe(404);
 await expect(page.getByRole("heading",{name:"Your project updates"})).toHaveCount(0);
});
