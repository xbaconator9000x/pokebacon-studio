// Non-intro browser QA starts in the editor using the same explicit opt-out
// a real user can choose in Appearance. The dedicated startup test deliberately
// does not use this fixture, so it exercises clean first-launch defaults.
const setStartupPreference = () => {
  try {
    const key='pokebacon-startup-intro';
    if(localStorage.getItem(key)===null)localStorage.setItem(key,'off');
  } catch {} // e.g. about:blank before navigating to the local test app
};
export async function studioQAPage(browser,options) {
  const page=await browser.newPage(options);
  await page.addInitScript(setStartupPreference);
  return page;
}
export async function studioQAContext(browser,options) {
  const context=await browser.newContext(options);
  await context.addInitScript(setStartupPreference);
  return context;
}
