import { beforeEach } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";



// Every test starts with an empty browser: no tabs, no stored data and no listeners.
beforeEach(() => {
  fakeBrowser.reset();
});
