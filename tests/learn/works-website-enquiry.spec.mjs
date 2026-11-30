import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";

test("UDA Works website brief validates meaningful scope before download",async ({page})=>{
 test.skip(test.info().project.name==="small-screen-no-js","Interactive worksheet needs JavaScript");
 await page.goto("/works");
 await page.getByRole("button",{name:"Download website discovery notes (.txt)"}).click();
 await expect(page.locator('section[aria-labelledby="website-enquiry-heading"] [role="alert"]')).toContainText("clear project goal");
 await expect(page.getByLabel("What does the website need to achieve? (at least 20 characters)"))
   .toHaveAttribute("aria-invalid","true");
});
test("Website enquiry kit downloads locally, without sending requests or promising work",async ({page})=>{
 test.skip(test.info().project.name==="small-screen-no-js","Interactive worksheet needs JavaScript");
 await page.goto("/works");
 await page.getByLabel("What does the website need to achieve? (at least 20 characters)")
   .fill("A fictional bakery wants a mobile-friendly site showing products and opening hours.");
 await page.getByLabel("Pages or sections needed (at least 3 characters)")
   .fill("Home, Menu, About, Contact");
 await page.getByLabel("Contact form",{exact:true}).check();
 await page.getByLabel("Domain and hosting situation").selectOption("Client needs a domain and hosting");
 await page.getByLabel("Who will provide and approve words, images and branding?")
   .fill("The client will provide approved materials");
 const writes=[];
 page.on("request",r=>{if(["POST","PUT","PATCH","DELETE"].includes(r.method()))writes.push(r.url());});
 const promise=page.waitForEvent("download");
 await page.getByRole("button",{name:"Download website discovery notes (.txt)"}).click();
 const downloaded=await promise;
 expect(downloaded.suggestedFilename()).toBe("uda-works-website-discovery.txt");
 const body=await readFile(await downloaded.path(),"utf8");
 for(const phrase of ["fictional bakery","Home, Menu, About, Contact","Contact form","Client needs a domain and hosting","Domain, hosting, renewal","not a quote","Nothing was sent to UDA"]){
  expect(body.toLowerCase()).toContain(phrase.toLowerCase());
 }
 expect(writes).toEqual([]);
 await expect(page.locator('section[aria-labelledby="website-enquiry-heading"] [role="alert"]')).toHaveCount(0);
});
test("Website discovery fits narrow phones and preserves planned-only messaging",async ({page})=>{
 await page.setViewportSize({width:320,height:640});
 await page.goto("/works");
 await expect(page.getByText("UDA Works is not yet accepting client projects.",{exact:false})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(test.info().project.name!=="small-screen-no-js"){
  expect(await page.getByRole("button",{name:"Download website discovery notes (.txt)"})
   .evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
 }
});
