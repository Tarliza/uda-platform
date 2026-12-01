import {test,expect} from "@playwright/test";
const pathways=[
  ["web-development","Web Development Foundations",["html-content","css-first-styles","javascript-first-interaction"]],
  ["python-programming","Python Programming Foundations",["strings-and-input","conditions","functions"]],
  ["data-analysis","Data Analysis Foundations",["clean-tables","averages-and-comparisons","charts-and-reporting"]],
];

test("UDA Learn presents complete production courses without claiming unavailable account services",async({page})=>{
  await page.goto("/learn");
  await expect(page.getByRole("heading",{level:1,name:"Learn by building."})).toBeVisible();
  await expect(page.getByRole("navigation",{name:"Learning pathways"}).locator("article.card")).toHaveCount(3);
  await expect(page.getByText("Account-based progress is undergoing controlled acceptance testing and is not generally available.",{exact:false})).toBeVisible();
  await expect(page.getByRole("link",{name:"Open your member workspace"})).toHaveAttribute("href","/member");
  await expect(page.getByText("Mentor assessment and verified certificates are not yet available",{exact:false})).toBeVisible();
  for(const [slug,name] of pathways){
    const card=page.locator("article.card").filter({hasText:name});
    await expect(card.getByRole("link",{name:"Explore the full four-unit course"})).toHaveAttribute("href",`/learn/${slug}/course`);
    await expect(card.getByRole("link",{name:"Start the full beginner lesson"})).toHaveAttribute("href",`/learn/${slug}/guide`);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
for(const [slug,name,units] of pathways){
  test(`${name} supports navigating to all four real units from the homepage`,async({page})=>{
    await page.goto("/learn");
    const card=page.locator("article.card").filter({hasText:name});
    await card.getByRole("link",{name:"Explore the full four-unit course"}).click();
    await expect(page).toHaveURL(new RegExp(`/learn/${slug}/course/?$`));
    await expect(page.getByRole("link",{name:"Open Unit 1"})).toHaveAttribute("href",`/learn/${slug}/guide`);
    const links=page.getByRole("link",{name:"Open this unit"});
    await expect(links).toHaveCount(3);
    for(let i=0;i<3;i++){
      await expect(links.nth(i)).toHaveAttribute("href",`/learn/${slug}/course/${units[i]}`);
    }
    const response=await page.goto(`/learn/${slug}/guide`);
    expect(response?.status()).toBe(200);
  });
}
test("no prototype learner workspace is accessible as a production route",async({request})=>{
  const response=await request.get("/demo/learning-workspace");
  expect(response.status()).toBe(404);
});
