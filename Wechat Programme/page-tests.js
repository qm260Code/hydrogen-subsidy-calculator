"use strict";

const assert = require("node:assert/strict");

const storage = new Map();
let pageDefinition;

global.wx = {
  getStorageSync(key) {
    return storage.has(key) ? storage.get(key) : "";
  },
  setStorageSync(key, value) {
    storage.set(key, value);
  },
  removeStorageSync(key) {
    storage.delete(key);
  },
  showShareMenu() {},
  showToast(options) {
    throw new Error(options.title);
  },
  showModal(options) {
    options.success({ confirm: true });
  },
  nextTick(callback) {
    callback();
  },
  pageScrollTo() {}
};

global.Page = (definition) => {
  pageDefinition = definition;
};

require("./pages/index/index.js");

const page = {
  ...pageDefinition,
  data: JSON.parse(JSON.stringify(pageDefinition.data)),
  setData(update) {
    this.data = { ...this.data, ...update };
  }
};

page.onLoad();
assert.equal(page.data.activeSceneKey, "vehicle");
assert.equal(page.data.formValues.rewardPerPointWan, 8);
assert.equal(page.data.groups.length, 5);

page.handleLoadExample();
page.handleCalculate();
assert.equal(page.data.result.finalPoints, 532.29);
assert.equal(page.data.result.subsidy, 42583200);
assert.equal(page.data.history.length, 1);

page.handleSceneTap({ currentTarget: { dataset: { key: "innovation" } } });
assert.equal(page.data.activeSceneKey, "innovation");
assert.equal(page.data.scene.title, "创新应用场景");

page.handleLoadExample();
page.handleCalculate();
assert.equal(page.data.result.finalPoints, 24);
assert.equal(page.data.history.length, 2);

page.handleClearHistory();
assert.equal(page.data.history.length, 0);
assert.equal(page.onShareAppMessage().path, "/pages/index/index");

console.log("All mini program page tests passed.");
