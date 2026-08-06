"use strict";

const Engine = require("../../utils/calculator");
const { scenes, rewardField } = require("../../utils/scenes");

const HISTORY_KEY = "hydrogen-subsidy-calculator-history-v1";
const REWARD_RATE_KEY = "hydrogen-subsidy-calculator-reward-rate-wan-v2";
const HISTORY_LIMIT = 20;
const SCENE_KEYS = Object.keys(scenes);

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const conditionMatches = (condition, values) => !condition || String(values[condition[0]]) === String(condition[1]);

function allFields(scene) {
  return scene.groups.reduce((fields, group) => fields.concat(group.fields), []).concat(rewardField);
}

function initialValues(scene, overrides, rewardRate) {
  const supplied = overrides || {};
  const values = {};
  allFields(scene).forEach((field) => {
    if (hasOwn(supplied, field.name)) values[field.name] = supplied[field.name];
    else if (field.name === rewardField.name) values[field.name] = rewardRate;
    else if (field.type === "select") values[field.name] = field.options[0][0];
    else if (field.type === "checkbox") values[field.name] = false;
    else values[field.name] = hasOwn(field, "value") ? field.value : "";
  });
  return values;
}

function buildGroups(scene, values) {
  const sourceGroups = scene.groups.concat([{ title: "补贴估算参数", fields: [rewardField] }]);
  return sourceGroups.map((group, groupIndex) => ({
    key: `group-${groupIndex}`,
    title: group.title,
    visible: conditionMatches(group.visibleWhen, values),
    fields: group.fields.map((field) => {
      const value = hasOwn(values, field.name) ? values[field.name] : "";
      const optionLabels = field.type === "select" ? field.options.map((option) => option[1]) : [];
      const optionIndex = field.type === "select"
        ? Math.max(0, field.options.findIndex((option) => String(option[0]) === String(value)))
        : 0;
      return {
        ...field,
        key: field.name,
        value,
        visible: conditionMatches(field.visibleWhen, values),
        isSelect: field.type === "select",
        isCheckbox: field.type === "checkbox",
        isNumber: field.type === "number",
        inputType: field.min == null ? "text" : "digit",
        optionLabels,
        optionIndex,
        optionLabel: optionLabels[optionIndex] || "请选择"
      };
    })
  }));
}

function findField(scene, name) {
  return allFields(scene).find((field) => field.name === name);
}

function formatNumber(value, digits = 2) {
  const number = Number(value || 0);
  if (!Number.isFinite(number)) return "0";
  const fixed = number.toFixed(digits);
  const parts = fixed.split(".");
  const sign = parts[0].startsWith("-") ? "-" : "";
  const integer = parts[0].replace("-", "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const decimal = (parts[1] || "").replace(/0+$/, "");
  return `${sign}${integer}${decimal ? `.${decimal}` : ""}`;
}

function formatMoney(value) {
  return `¥ ${formatNumber(Math.round(Number(value || 0)), 0)}`;
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function formatTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function capSummary(result) {
  const parts = [];
  if (result.cityRemaining != null) parts.push(`本城市群剩余额度 ${formatNumber(result.cityRemaining)} 分`);
  if (result.nationalRemaining != null) parts.push(`全国剩余额度 ${formatNumber(result.nationalRemaining)} 分`);
  if (result.cityRemaining == null && result.nationalRemaining == null) parts.push("单件/单项目上限已在积分明细中执行");
  else parts.push(`本次封顶扣减 ${formatNumber(result.deducted)} 分`);
  return parts.join("；");
}

function prepareResult(result) {
  const hardFailures = result.checks.filter((item) => item.severity === "hard" && !item.passed);
  const warnings = result.checks.filter((item) => item.severity === "warning" && !item.passed);
  return {
    ...result,
    eligibilityTitle: result.eligible ? "符合自动核算条件" : "存在不合规项，本次可奖励积分按0处理",
    eligibilitySummary: result.eligible
      ? (warnings.length ? `通过硬性条件；另有 ${warnings.length} 项试点目标预警` : "硬性条件与已录入目标均通过")
      : `共 ${hardFailures.length} 项硬性条件未通过`,
    formattedFinalPoints: formatNumber(result.finalPoints),
    formattedSubsidy: formatMoney(result.subsidy),
    formattedRewardRate: formatNumber(result.rewardPerPointWan, 4),
    formattedCalculated: formatNumber(result.calculatedBeforeEligibility),
    formattedRawPoints: formatNumber(result.rawPoints),
    capSummary: capSummary(result),
    breakdown: result.breakdown.map((item, index) => ({
      ...item,
      key: `breakdown-${index}`,
      formattedValue: formatNumber(item.value)
    })),
    checks: result.checks.map((item, index) => ({
      ...item,
      key: `check-${index}`,
      symbol: item.passed ? "✓" : item.severity === "warning" ? "!" : "×",
      statusClass: item.passed ? "is-pass" : item.severity === "warning" ? "is-warning" : "is-fail"
    })),
    materials: result.materials.map((item, index) => ({ key: `material-${index}`, text: item }))
  };
}

function readRewardRate() {
  const raw = wx.getStorageSync(REWARD_RATE_KEY);
  if (raw == null || raw === "") return 8;
  const stored = Number(raw);
  return Number.isFinite(stored) && stored >= 0 ? stored : 8;
}

function readHistory() {
  const history = wx.getStorageSync(HISTORY_KEY);
  return Array.isArray(history) ? history : [];
}

function decorateHistory(history) {
  return history.map((item) => ({
    ...item,
    formattedPoints: formatNumber(item.finalPoints),
    formattedSubsidy: formatMoney(item.subsidy),
    formattedRewardRate: formatNumber(item.rewardPerPointWan == null ? 8 : item.rewardPerPointWan, 4),
    timestampLabel: formatTimestamp(item.timestamp)
  }));
}

Page({
  data: {
    sceneTabs: SCENE_KEYS.map((key) => ({ key, number: scenes[key].number, title: scenes[key].title })),
    activeSceneKey: "vehicle",
    scene: scenes.vehicle,
    groups: [],
    formValues: {},
    result: null,
    history: [],
    showPolicy: false
  },

  onLoad() {
    this.loadScene("vehicle");
    this.refreshHistory();
    wx.showShareMenu({ menus: ["shareAppMessage", "shareTimeline"] });
  },

  loadScene(sceneKey, overrides) {
    const scene = scenes[sceneKey] || scenes.vehicle;
    const values = initialValues(scene, overrides, readRewardRate());
    this.setData({
      activeSceneKey: sceneKey,
      scene,
      formValues: values,
      groups: buildGroups(scene, values),
      result: null
    });
  },

  refreshHistory() {
    this.setData({ history: decorateHistory(readHistory()) });
  },

  handleSceneTap(event) {
    this.loadScene(event.currentTarget.dataset.key);
  },

  handleInput(event) {
    const name = event.currentTarget.dataset.name;
    this.setData({ formValues: { ...this.data.formValues, [name]: event.detail.value } });
  },

  handlePickerChange(event) {
    const name = event.currentTarget.dataset.name;
    const field = findField(this.data.scene, name);
    const option = field && field.options[Number(event.detail.value)];
    if (!option) return;
    const values = { ...this.data.formValues, [name]: option[0] };
    this.setData({ formValues: values, groups: buildGroups(this.data.scene, values), result: null });
  },

  handleSwitchChange(event) {
    const name = event.currentTarget.dataset.name;
    this.setData({ formValues: { ...this.data.formValues, [name]: event.detail.value } });
  },

  handleLoadExample() {
    this.loadScene(this.data.activeSceneKey, this.data.scene.example);
  },

  handleReset() {
    this.loadScene(this.data.activeSceneKey);
  },

  validateVisibleRequiredFields() {
    const visibleFields = this.data.groups
      .filter((group) => group.visible)
      .reduce((fields, group) => fields.concat(group.fields.filter((field) => field.visible)), []);
    const missing = visibleFields.find((field) => field.required && (
      field.isCheckbox ? !this.data.formValues[field.name] : this.data.formValues[field.name] === ""
    ));
    if (!missing) return true;
    wx.showToast({ title: `请填写或确认：${missing.label}`, icon: "none", duration: 2500 });
    return false;
  },

  handleCalculate() {
    if (!this.validateVisibleRequiredFields()) return;
    try {
      const values = { ...this.data.formValues };
      wx.setStorageSync(REWARD_RATE_KEY, String(values.rewardPerPointWan));
      const result = Engine.calculate(this.data.activeSceneKey, values);
      const history = readHistory();
      history.unshift({
        id: Date.now(),
        scene: result.scene,
        yearLabel: result.yearLabel,
        finalPoints: result.finalPoints,
        subsidy: result.subsidy,
        eligible: result.eligible,
        rewardPerPointWan: result.rewardPerPointWan,
        timestamp: new Date().toISOString()
      });
      wx.setStorageSync(HISTORY_KEY, history.slice(0, HISTORY_LIMIT));
      this.setData({ result: prepareResult(result), history: decorateHistory(history.slice(0, HISTORY_LIMIT)) });
      wx.nextTick(() => wx.pageScrollTo({ selector: "#result-panel", duration: 300 }));
    } catch (error) {
      wx.showToast({ title: error.message || "无法完成计算", icon: "none", duration: 2500 });
    }
  },

  handleClearHistory() {
    wx.showModal({
      title: "清空计算记录",
      content: "确定清空当前微信中的全部计算记录吗？",
      confirmColor: "#007bc0",
      success: (response) => {
        if (!response.confirm) return;
        wx.removeStorageSync(HISTORY_KEY);
        this.refreshHistory();
      }
    });
  },

  openPolicy() {
    this.setData({ showPolicy: true });
  },

  closePolicy() {
    this.setData({ showPolicy: false });
  },

  noop() {},

  onShareAppMessage() {
    return { title: "氢能应用场景积分与补贴计算器", path: "/pages/index/index" };
  },

  onShareTimeline() {
    return { title: "氢能应用场景积分与补贴计算器" };
  }
});
