(function () {
  "use strict";

  const Engine = window.PolicyEngine;
  const HISTORY_KEY = "hydrogen-subsidy-calculator-history-v1";
  const REWARD_RATE_KEY = "hydrogen-subsidy-calculator-reward-rate-wan-v2";
  const HISTORY_LIMIT = 20;

  const yearField = {
    name: "year",
    label: "试点年度",
    type: "select",
    required: true,
    options: [
      [1, "第1年度（2026）"], [2, "第2年度（2027）"], [3, "第3年度（2028）"], [4, "第4年度（2029）"]
    ]
  };

  const domesticField = {
    name: "domestic",
    label: "确认相关产品均在国内生产、销售和使用",
    type: "checkbox",
    required: true
  };

  const rewardField = {
    name: "rewardPerPointWan",
    label: "每积分补贴金额",
    type: "number",
    min: 0,
    step: 0.01,
    unit: "万元/积分",
    required: true,
    value: 8,
    help: "政策原文为原则上8万元/积分；可按测算或主管部门最新口径调整"
  };

  const historyFields = [
    { name: "cityHistory", label: "本城市群试点期历史已获积分", type: "number", min: 0, unit: "分", value: 0 },
    { name: "nationalHistory", label: "全部城市群试点期历史已获积分", type: "number", min: 0, unit: "分", value: 0 }
  ];

  const electrolyserFields = [
    { name: "electrolyserType", label: "水电解技术类型", type: "select", options: [["alkaline", "碱性水电解"], ["pem", "PEM水电解"]] },
    { name: "electrolyserEnergy", label: "水电解系统能耗", type: "number", min: 0, step: 0.01, unit: "kWh/Nm³" },
    { name: "rampRate", label: "电流升降速率", type: "number", min: 0, step: 0.1, unit: "%/s" }
  ];

  const scenes = {
    vehicle: {
      number: "01",
      title: "燃料电池汽车",
      kicker: "交通应用场景",
      description: "核算车辆推广标准车积分、年度系数、特殊车辆加成及氢能供应积分。",
      groups: [
        {
          title: "基础信息",
          fields: [
            yearField,
            { name: "vehicleType", label: "车辆类别", type: "select", options: Object.entries(Engine.VEHICLE_CONFIG).map(([key, value]) => [key, value.label]) },
            { name: "vehicleCount", label: "本年度推广数量", type: "number", min: 0, step: 1, unit: "辆" },
            { name: "stackPower", label: "燃料电池系统额定功率", type: "number", min: 0, step: 0.1, unit: "kW" },
            { name: "motorPower", label: "驱动电机额定功率", type: "number", min: 0, step: 0.1, unit: "kW", help: "乘用车亦可填写；商用车用于核验≥50%的功率比" },
            { name: "rangeKm", label: "纯氢续驶里程", type: "number", min: 0, unit: "km" },
            { name: "coldChain", label: "属于冷链运输车辆", type: "checkbox" }
          ]
        },
        {
          title: "技术合规",
          fields: [
            { name: "hydrogenConsumption", label: "车辆实际氢耗", type: "number", min: 0, step: 0.1, unit: "kg/100km" },
            { name: "stackDensity", label: "电堆功率密度", type: "number", min: 0, step: 0.1, unit: "kW/L" },
            { name: "systemDensity", label: "系统功率密度", type: "number", min: 0, step: 1, unit: "W/kg" },
            { name: "coldStartTemp", label: "低温冷起动温度", type: "number", step: 1, unit: "℃" },
            { name: "warrantyYears", label: "质保年限", type: "number", min: 0, step: 1, unit: "年" },
            { name: "warrantyKm", label: "质保里程", type: "number", min: 0, step: 1000, unit: "km" },
            { name: "hydrogenQuality", label: "确认氢气品质符合 GB/T 37244", type: "checkbox" },
            domesticField
          ]
        },
        {
          title: "氢能供应",
          fields: [
            { name: "totalHydrogen", label: "年度实际加氢量", type: "number", min: 0, step: 0.01, unit: "吨", help: "不按百吨向下取整" },
            { name: "renewableHydrogen", label: "其中：可再生能源制氢加注量", type: "number", min: 0, step: 0.01, unit: "吨" },
            { name: "highwayHydrogen", label: "其中：氢能高速公路站加注量", type: "number", min: 0, step: 0.01, unit: "吨" }
          ]
        },
        {
          title: "积分上限",
          fields: [historyFields[0]]
        }
      ],
      example: {
        year: 1, vehicleType: "heavy_31_plus", vehicleCount: 120, stackPower: 240, motorPower: 400,
        rangeKm: 650, coldChain: false, hydrogenConsumption: 9.2, stackDensity: 4.1, systemDensity: 460,
        coldStartTemp: -35, warrantyYears: 5, warrantyKm: 240000, hydrogenQuality: true, domestic: true,
        totalHydrogen: 1850, renewableHydrogen: 1100, highwayHydrogen: 600, cityHistory: 450
      }
    },
    green_chemicals: {
      number: "02",
      title: "绿色氨醇",
      kicker: "工业应用场景",
      description: "按可再生能源制氢实际应用量，以百吨为单位向下取整并分段累进核算。",
      groups: [
        { title: "基础信息", fields: [
          yearField,
          { name: "productType", label: "产品类型", type: "select", options: [["ammonia", "绿色氨"], ["methanol", "绿色甲醇"]] },
          { name: "renewableHydrogen", label: "企业年度可再生能源制氢应用量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "cityHydrogen", label: "城市群年度应用总量", type: "number", min: 0, step: 0.01, unit: "吨" },
          domesticField
        ] },
        { title: "项目与产销", fields: [
          { name: "designCapacity", label: "项目设计产能", type: "number", min: 0, unit: "吨/年" },
          { name: "hydrogenCapacity", label: "配套可再生能源制氢产能", type: "number", min: 0, unit: "吨/年" },
          { name: "actualProduction", label: "实际产量", type: "number", min: 0, unit: "吨" },
          { name: "actualSales", label: "实际销售量", type: "number", min: 0, unit: "吨" },
          { name: "hydrogenPrice", label: "终端氢价", type: "number", min: 0, step: 0.01, unit: "元/kg" },
          { name: "supplyAgreement", label: "已具备供销合作协议", type: "checkbox" }
        ] },
        { title: "技术参数", fields: [
          ...electrolyserFields,
          { name: "minLoad", label: "生产系统最小调节负荷", type: "number", min: 0, step: 0.1, unit: "%" },
          { name: "maxLoad", label: "生产系统最大调节负荷", type: "number", min: 0, step: 0.1, unit: "%" }
        ] },
        { title: "积分上限", fields: historyFields }
      ],
      example: {
        year: 1, productType: "ammonia", renewableHydrogen: 20050, cityHydrogen: 28500, domestic: true,
        designCapacity: 120000, hydrogenCapacity: 24000, actualProduction: 80000, actualSales: 76000, hydrogenPrice: 23.5,
        supplyAgreement: true, electrolyserType: "alkaline", electrolyserEnergy: 4.8, rampRate: 1.5,
        minLoad: 28, maxLoad: 112, cityHistory: 300, nationalHistory: 600
      }
    },
    chemical_replacement: {
      number: "03",
      title: "氢基化工原料替代",
      kicker: "工业应用场景",
      description: "核验年度可再生氢替代比例，并按实际替代量分段累进计算积分。",
      groups: [
        { title: "基础信息", fields: [
          yearField,
          { name: "renewableHydrogen", label: "可再生能源氢实际替代量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "totalHydrogen", label: "项目全部用氢量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "cityHydrogen", label: "城市群可再生能源氢应用量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "hydrogenPrice", label: "终端氢价", type: "number", min: 0, step: 0.01, unit: "元/kg" },
          domesticField
        ] },
        { title: "项目条件", fields: [
          { name: "completedProject", label: "至少1个氢基化工项目已建成投产", type: "checkbox" },
          { name: "hydrogenCapacity", label: "配套可再生能源制氢产能", type: "number", min: 0, unit: "吨/年" },
          { name: "stableChannels", label: "具备稳定原材料和产品销售渠道", type: "checkbox" }
        ] },
        { title: "技术参数", fields: electrolyserFields },
        { title: "积分上限", fields: historyFields }
      ],
      example: {
        year: 2, renewableHydrogen: 8500, totalHydrogen: 120000, cityHydrogen: 16000, hydrogenPrice: 24,
        domestic: true, completedProject: true, hydrogenCapacity: 15000, stableChannels: true,
        electrolyserType: "pem", electrolyserEnergy: 4.6, rampRate: 12, cityHistory: 200, nationalHistory: 420
      }
    },
    metallurgy: {
      number: "04",
      title: "氢冶金",
      kicker: "工业应用场景",
      description: "对清洁低碳氢基础积分与可再生氢额外积分分别取整核算。",
      groups: [
        { title: "用氢信息", fields: [
          yearField,
          { name: "cleanHydrogen", label: "清洁低碳氢总应用量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "renewableHydrogen", label: "其中：可再生能源制氢应用量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "cityHydrogen", label: "城市群清洁低碳氢应用量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "recognizedHydrogen", label: "确认清洁低碳氢已获主管部门认定", type: "checkbox" },
          domesticField
        ] },
        { title: "冶金与产能参数", fields: [
          { name: "hydrogenContent", label: "入炉还原气氢含量", type: "number", min: 0, max: 100, step: 0.1, unit: "%" },
          { name: "oreType", label: "矿石类型", type: "select", options: [["general", "一般原料"], ["vanadium_titanium", "钒钛磁铁矿"]] },
          { name: "metallizationRate", label: "直接还原铁金属化率", type: "number", min: 0, max: 100, step: 0.1, unit: "%" },
          { name: "designCapacity", label: "项目设计产能", type: "number", min: 0, unit: "吨/年" },
          { name: "hydrogenCapacity", label: "清洁低碳氢产能", type: "number", min: 0, unit: "吨/年" },
          { name: "actualProduction", label: "实际产量", type: "number", min: 0, unit: "吨" },
          { name: "projectReady", label: "至少1个氢冶金项目已建成或在建", type: "checkbox" },
          { name: "supplyAgreement", label: "已具备上下游合作协议", type: "checkbox" }
        ] },
        { title: "价格目标", fields: [
          { name: "renewablePrice", label: "可再生能源氢终端价格", type: "number", min: 0, step: 0.01, unit: "元/kg" },
          { name: "byproductPrice", label: "工业副产氢终端价格", type: "number", min: 0, step: 0.01, unit: "元/kg" }
        ] },
        { title: "积分上限", fields: historyFields }
      ],
      example: {
        year: 1, cleanHydrogen: 18000, renewableHydrogen: 7500, cityHydrogen: 26000,
        recognizedHydrogen: true, domestic: true, hydrogenContent: 62, oreType: "general", metallizationRate: 93.5,
        designCapacity: 500000, hydrogenCapacity: 18000, actualProduction: 380000, projectReady: true,
        supplyAgreement: true, renewablePrice: 24.5, byproductPrice: 14, cityHistory: 500, nationalHistory: 900
      }
    },
    co_firing: {
      number: "05",
      title: "掺氢燃烧",
      kicker: "工业与城镇燃气场景",
      description: "根据工业燃烧或城镇燃气场景的专项门槛，对可再生能源氢应用量计分。",
      groups: [
        { title: "基础信息", fields: [
          yearField,
          { name: "projectType", label: "项目类型", type: "select", options: [["industrial", "工业燃烧"], ["city_gas", "城镇燃气"]] },
          { name: "renewableHydrogen", label: "企业可再生能源制氢应用量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "cityHydrogen", label: "城市群应用总量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "blendRatio", label: "掺氢比例", type: "number", min: 0, max: 100, step: 0.1, unit: "%", visibleWhen: ["projectType", "industrial"] },
          { name: "userCount", label: "终端用户数量", type: "number", min: 0, step: 1, unit: "户", visibleWhen: ["projectType", "city_gas"] },
          { name: "hydrogenPrice", label: "终端氢价", type: "number", min: 0, step: 0.01, unit: "元/kg" },
          domesticField
        ] },
        { title: "项目与证明", fields: [
          { name: "projectReady", label: "至少1个掺氢燃烧项目已建成或在建", type: "checkbox" },
          { name: "pipelineReady", label: "至少1条输氢管道已建成或在建", type: "checkbox" },
          { name: "renewableResources", label: "确认具备丰富的可再生能源制氢资源", type: "checkbox" },
          { name: "salesMatched", label: "用氢量已与发电量、燃气销量或供热量对应", type: "checkbox" }
        ] },
        { title: "积分上限", fields: historyFields }
      ],
      example: {
        year: 1, projectType: "industrial", renewableHydrogen: 12500, cityHydrogen: 21000, blendRatio: 8,
        userCount: 0, hydrogenPrice: 24, domestic: true, projectReady: true, pipelineReady: true,
        renewableResources: true, salesMatched: true, cityHistory: 260, nationalHistory: 510
      }
    },
    innovation: {
      number: "06",
      title: "创新应用场景",
      kicker: "创新示范与精准用氢",
      description: "支持按动力系统额定功率核算的装备/项目，以及按可再生氢应用量核算的电子、制药等项目。",
      groups: [
        { title: "核算路径", fields: [
          yearField,
          { name: "innovationMode", label: "创新场景核算类型", type: "select", options: [["power", "氢动力装备、备用电源、热电联供、氢储能（按功率）"], ["hydrogen", "电子、制药等（按用氢量）"]] },
          domesticField
        ] },
        { title: "装备或项目信息", visibleWhen: ["innovationMode", "power"], fields: [
          { name: "innovationType", label: "具体应用场景", type: "select", options: Object.entries(Engine.INNOVATION_CONFIG).map(([key, value]) => [key, value.label]) },
          { name: "powerSystemType", label: "动力系统类型", type: "select", options: [["fuel_cell", "燃料电池系统"], ["other_hydrogen", "氢内燃机、氢涡轮等动力系统"]] },
          { name: "quantity", label: "推广数量/项目数量", type: "number", min: 0, step: 1, unit: "辆/架/项目", help: "按所选场景对应的辆、艘、架或项目数量填写" },
          { name: "systemPower", label: "单件/单项目动力系统额定功率", type: "number", min: 0, step: 0.01, unit: "kW" },
          { name: "powerProjectReady", label: "具有1个及以上已建成或在建的相关项目", type: "checkbox" },
          { name: "powerHydrogenResources", label: "具备较强的清洁低碳氢资源保障能力", type: "checkbox" }
        ] },
        { title: "燃料电池技术参数", visibleWhen: ["innovationMode", "power"], fields: [
          { name: "coldStartTemp", label: "低温冷起动温度", type: "number", step: 0.1, unit: "℃", visibleWhen: ["powerSystemType", "fuel_cell"], help: "船舶场景不适用" },
          { name: "degradation", label: "2,000h后额定参考电流下功率衰减", type: "number", min: 0, step: 0.01, unit: "%", visibleWhen: ["powerSystemType", "fuel_cell"] },
          { name: "drivePower", label: "总驱动额定功率", type: "number", min: 0, step: 0.01, unit: "kW", visibleWhen: ["powerSystemType", "fuel_cell"], help: "用于轨道机车、船舶、矿卡、叉车和航空器功率比校验" },
          { name: "generationEfficiency", label: "额定功率下发电效率", type: "number", min: 0, max: 100, step: 0.1, unit: "%", visibleWhen: ["powerSystemType", "fuel_cell"], help: "用于备用电源、热电联供和氢储能发电" },
          { name: "totalEfficiency", label: "热电联供系统综合效率", type: "number", min: 0, max: 100, step: 0.1, unit: "%", visibleWhen: ["powerSystemType", "fuel_cell"], help: "仅热电联供场景使用" },
          { name: "otherTechCompliant", label: "确认非燃料电池动力系统满足适用技术要求", type: "checkbox", visibleWhen: ["powerSystemType", "other_hydrogen"] }
        ] },
        { title: "电子/制药项目与用氢", visibleWhen: ["innovationMode", "hydrogen"], fields: [
          { name: "industryType", label: "具体应用行业", type: "select", options: [["electronics", "电子"], ["pharma", "制药"]] },
          { name: "renewableHydrogen", label: "企业年度可再生能源制氢应用量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "cityHydrogen", label: "城市群年度应用总量", type: "number", min: 0, step: 0.01, unit: "吨" },
          { name: "hydrogenPurity", label: "提纯后氢气纯度", type: "number", min: 0, max: 100, step: 0.0001, unit: "%" },
          { name: "hydrogenPrice", label: "提纯前氢气供给价格", type: "number", min: 0, step: 0.01, unit: "元/kg" },
          { name: "renewableSource", label: "确认氢源为可再生能源制氢", type: "checkbox" },
          { name: "industryProjectReady", label: "具有1个及以上已建成或在建的相关项目", type: "checkbox" },
          { name: "industryHydrogenResources", label: "具备较强的清洁低碳氢资源保障能力", type: "checkbox" },
          { name: "salesMatched", label: "用氢量已与终端产品实际销售情况对应", type: "checkbox" }
        ] },
        { title: "积分上限", visibleWhen: ["innovationMode", "hydrogen"], fields: historyFields }
      ],
      example: {
        year: 1, innovationMode: "power", innovationType: "rail", powerSystemType: "fuel_cell",
        quantity: 3, systemPower: 800, drivePower: 2500, coldStartTemp: -35, degradation: 8.5,
        generationEfficiency: 55, totalEfficiency: 78, powerProjectReady: true, powerHydrogenResources: true,
        domestic: true, cityHistory: 0, nationalHistory: 0
      }
    }
  };

  const state = { activeScene: "vehicle", lastResult: null };
  const elements = {
    nav: document.getElementById("scene-nav"),
    kicker: document.getElementById("scene-kicker"),
    title: document.getElementById("scene-title"),
    description: document.getElementById("scene-description"),
    form: document.getElementById("calculator-form"),
    fields: document.getElementById("form-fields"),
    resultEmpty: document.getElementById("result-empty"),
    resultContent: document.getElementById("result-content"),
    resultPanel: document.getElementById("result-panel"),
    historyList: document.getElementById("history-list"),
    helpButton: document.getElementById("help-button"),
    drawer: document.getElementById("policy-notes")
  };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
  }

  function formatNumber(value, digits = 2) {
    return Number(value || 0).toLocaleString("zh-CN", { maximumFractionDigits: digits });
  }

  function formatMoney(value) {
    return `¥ ${Number(value || 0).toLocaleString("zh-CN", { maximumFractionDigits: 0 })}`;
  }

  function renderNavigation() {
    elements.nav.innerHTML = Object.entries(scenes).map(([key, scene]) => `
      <button class="scene-button" type="button" data-scene="${key}" aria-current="${key === state.activeScene ? "page" : "false"}">
        <span class="scene-number">${scene.number}</span>
        <span>${scene.title}</span>
      </button>
    `).join("");
  }

  function readRewardRate() {
    const raw = localStorage.getItem(REWARD_RATE_KEY);
    if (raw == null || raw === "") return 8;
    const stored = Number(raw);
    return Number.isFinite(stored) && stored >= 0 ? stored : 8;
  }

  function renderScene(sceneKey, values) {
    state.activeScene = sceneKey;
    state.lastResult = null;
    const scene = scenes[sceneKey];
    window.location.hash = sceneKey;
    renderNavigation();
    elements.kicker.textContent = scene.kicker;
    elements.title.textContent = scene.title;
    elements.description.textContent = scene.description;
    const sceneValues = { ...(values || {}) };
    if (!Object.prototype.hasOwnProperty.call(sceneValues, rewardField.name)) sceneValues[rewardField.name] = readRewardRate();
    const groups = [...scene.groups, { title: "补贴估算参数", fields: [rewardField] }];
    elements.fields.innerHTML = groups.map((group) => {
      const conditional = group.visibleWhen ? ` data-visible-field="${group.visibleWhen[0]}" data-visible-value="${group.visibleWhen[1]}"` : "";
      const hiddenClass = group.visibleWhen ? " conditional-field" : "";
      return `
      <section class="form-group-section${hiddenClass}"${conditional}>
        <h4 class="group-title">${escapeHtml(group.title)}</h4>
        <div class="field-grid">
          ${group.fields.map((field) => renderField(field, sceneValues)).join("")}
        </div>
      </section>`;
    }).join("");
    resetResult();
    bindConditionalFields();
    document.title = `${scene.title}｜氢能积分与补贴计算器`;
  }

  function renderField(field, values) {
    const value = Object.prototype.hasOwnProperty.call(values, field.name) ? values[field.name] : (field.value ?? "");
    const conditional = field.visibleWhen ? ` data-visible-field="${field.visibleWhen[0]}" data-visible-value="${field.visibleWhen[1]}"` : "";
    const hiddenClass = field.visibleWhen ? " conditional-field" : "";
    const required = field.required ? " required" : "";
    const requiredMark = field.required ? '<span class="required-mark" aria-hidden="true"> *</span>' : "";
    const help = field.help ? `<small class="field-help" id="help-${field.name}">${escapeHtml(field.help)}</small>` : "";
    const describedBy = field.help ? ` aria-describedby="help-${field.name}"` : "";

    if (field.type === "checkbox") {
      const checked = value === true ? " checked" : "";
      return `<div class="field field-wide${hiddenClass}"${conditional}>
        <div class="check-field">
          <input id="${field.name}" name="${field.name}" type="checkbox"${checked}${required}>
          <label for="${field.name}">${escapeHtml(field.label)}${requiredMark}</label>
        </div>${help}
      </div>`;
    }

    if (field.type === "select") {
      const options = field.options.map(([optionValue, label]) => `<option value="${escapeHtml(optionValue)}"${String(optionValue) === String(value) ? " selected" : ""}>${escapeHtml(label)}</option>`).join("");
      return `<div class="field${hiddenClass}"${conditional}>
        <label for="${field.name}">${escapeHtml(field.label)}${requiredMark}</label>
        <select class="form-select" id="${field.name}" name="${field.name}"${required}${describedBy}>${options}</select>${help}
      </div>`;
    }

    const attrs = [
      field.min != null ? `min="${field.min}"` : "",
      field.max != null ? `max="${field.max}"` : "",
      field.step != null ? `step="${field.step}"` : "step=\"any\"",
      required,
      describedBy
    ].filter(Boolean).join(" ");
    return `<div class="field${hiddenClass}"${conditional}>
      <label for="${field.name}">${escapeHtml(field.label)}${requiredMark}</label>
      <div class="input-shell">
        <input class="form-input" id="${field.name}" name="${field.name}" type="number" value="${escapeHtml(value)}" ${attrs}>
        ${field.unit ? `<span class="input-unit">${escapeHtml(field.unit)}</span>` : ""}
      </div>${help}
    </div>`;
  }

  function bindConditionalFields() {
    const conditionalFields = [...elements.form.querySelectorAll(".conditional-field")];
    const update = () => {
      conditionalFields.forEach((container) => {
        const controller = elements.form.elements[container.dataset.visibleField];
        const visible = controller && controller.value === container.dataset.visibleValue;
        container.classList.toggle("conditional-hidden", !visible);
      });
      elements.form.querySelectorAll("input, select").forEach((field) => {
        field.disabled = Boolean(field.closest(".conditional-hidden"));
      });
    };
    const controllers = new Set(conditionalFields.map((container) => container.dataset.visibleField));
    controllers.forEach((name) => elements.form.elements[name]?.addEventListener("change", update));
    update();
  }

  function serializeForm() {
    const data = {};
    const formData = new FormData(elements.form);
    for (const [name, value] of formData.entries()) data[name] = value;
    elements.form.querySelectorAll('input[type="checkbox"]:not(:disabled)').forEach((input) => { data[input.name] = input.checked; });
    return data;
  }

  function resetResult() {
    elements.resultEmpty.hidden = false;
    elements.resultContent.hidden = true;
    elements.resultContent.innerHTML = "";
  }

  function renderResult(result) {
    const hardFailures = result.checks.filter((item) => item.severity === "hard" && !item.passed);
    const warnings = result.checks.filter((item) => item.severity === "warning" && !item.passed);
    const capParts = [
      result.cityRemaining == null ? null : `本城市群剩余额度 ${formatNumber(result.cityRemaining)} 分`,
      result.nationalRemaining == null ? null : `全国剩余额度 ${formatNumber(result.nationalRemaining)} 分`,
      result.cityRemaining == null && result.nationalRemaining == null
        ? "单件/单项目上限已在积分明细中执行"
        : `本次封顶扣减 ${formatNumber(result.deducted)} 分`
    ].filter(Boolean).join("；");

    elements.resultContent.innerHTML = `
      <div class="eligibility-banner${result.eligible ? "" : " is-ineligible"}">
        <strong>${result.eligible ? "符合自动核算条件" : "存在不合规项，本次可奖励积分按0处理"}</strong>
        <span>${result.eligible ? (warnings.length ? `通过硬性条件；另有 ${warnings.length} 项试点目标预警` : "硬性条件与已录入目标均通过") : `共 ${hardFailures.length} 项硬性条件未通过`}</span>
      </div>
      <div class="result-hero">
        <div class="metric-card">
          <span class="metric-label">最终可奖励积分</span>
          <span class="metric-value">${formatNumber(result.finalPoints)}<span class="metric-unit">分</span></span>
        </div>
        <div class="metric-card">
          <span class="metric-label">预估奖励金额（按 ${formatNumber(result.rewardPerPointWan, 4)} 万元/积分）</span>
          <span class="metric-value">${formatMoney(result.subsidy)}</span>
        </div>
      </div>
      <section class="result-block">
        <h4>积分核算明细</h4>
        <ul class="breakdown-list">
          ${result.breakdown.map((item) => `<li class="breakdown-item"><span>${escapeHtml(item.label)}${item.detail ? `<small>${escapeHtml(item.detail)}</small>` : ""}</span><span class="breakdown-value">${formatNumber(item.value)} ${escapeHtml(item.unit)}</span></li>`).join("")}
          <li class="breakdown-item"><strong>条件校验前原始积分</strong><strong class="breakdown-value">${formatNumber(result.calculatedBeforeEligibility)} 分</strong></li>
          <li class="breakdown-item"><strong>合规后原始积分</strong><strong class="breakdown-value">${formatNumber(result.rawPoints)} 分</strong></li>
        </ul>
        <div class="cap-note">${escapeHtml(capParts)}</div>
      </section>
      <section class="result-block">
        <h4>政策条件校验</h4>
        <ul class="check-list">
          ${result.checks.map(renderCheck).join("")}
        </ul>
      </section>
      <section class="result-block">
        <h4>建议准备的证明材料</h4>
        <ul class="material-list">${result.materials.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
      </section>
    `;
    elements.resultEmpty.hidden = true;
    elements.resultContent.hidden = false;
  }

  function renderCheck(item) {
    const statusClass = item.passed ? "is-pass" : item.severity === "warning" ? "is-warning" : "is-fail";
    const symbol = item.passed ? "✓" : item.severity === "warning" ? "!" : "×";
    return `<li class="check-item ${statusClass}">
      <span class="check-status" aria-hidden="true">${symbol}</span>
      <span class="check-copy"><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.detail)}</span></span>
    </li>`;
  }

  function readHistory() {
    try {
      const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(history) ? history : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(result) {
    const history = readHistory();
    history.unshift({
      id: Date.now(), scene: result.scene, yearLabel: result.yearLabel,
      finalPoints: result.finalPoints, subsidy: result.subsidy, eligible: result.eligible,
      rewardPerPointWan: result.rewardPerPointWan,
      timestamp: new Date().toISOString()
    });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, HISTORY_LIMIT)));
    renderHistory();
  }

  function renderHistory() {
    const history = readHistory();
    if (!history.length) {
      elements.historyList.innerHTML = '<p class="history-empty">暂无记录。计算完成后，最近20条结果会仅保存在当前浏览器中。</p>';
      return;
    }
    elements.historyList.innerHTML = history.map((item) => `
      <article class="history-item">
        <div><strong>${escapeHtml(item.scene)}</strong><span class="history-meta">${escapeHtml(item.yearLabel)}</span></div>
        <div><strong>${formatNumber(item.finalPoints)} 分</strong><span class="history-meta">最终积分</span></div>
        <div><strong>${formatMoney(item.subsidy)}</strong><span class="history-meta">按 ${formatNumber(item.rewardPerPointWan == null ? 8 : item.rewardPerPointWan, 4)} 万元/积分</span></div>
        <div><span>${item.eligible ? "合规" : "不合规"}</span><span class="history-meta">${new Date(item.timestamp).toLocaleString("zh-CN")}</span></div>
      </article>
    `).join("");
  }

  function openDrawer() {
    elements.drawer.hidden = false;
    elements.helpButton.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    elements.drawer.querySelector(".icon-button").focus();
  }

  function closeDrawer() {
    elements.drawer.hidden = true;
    elements.helpButton.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    elements.helpButton.focus();
  }

  elements.nav.addEventListener("click", (event) => {
    const button = event.target.closest("[data-scene]");
    if (button) renderScene(button.dataset.scene);
  });

  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!elements.form.reportValidity()) return;
    try {
      const data = serializeForm();
      localStorage.setItem(REWARD_RATE_KEY, String(data.rewardPerPointWan));
      const result = Engine.calculate(state.activeScene, data);
      state.lastResult = result;
      renderResult(result);
      saveHistory(result);
      if (window.matchMedia("(max-width: 1120px)").matches) elements.resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      elements.resultEmpty.hidden = true;
      elements.resultContent.hidden = false;
      elements.resultContent.innerHTML = `<div class="eligibility-banner is-ineligible"><strong>无法完成计算</strong><span>${escapeHtml(error.message)}</span></div>`;
    }
  });

  document.getElementById("load-example").addEventListener("click", () => renderScene(state.activeScene, scenes[state.activeScene].example));
  document.getElementById("reset-form").addEventListener("click", () => renderScene(state.activeScene));
  document.getElementById("clear-history").addEventListener("click", () => {
    if (window.confirm("确定清空当前浏览器中的全部计算记录吗？")) {
      localStorage.removeItem(HISTORY_KEY);
      renderHistory();
    }
  });
  elements.helpButton.addEventListener("click", openDrawer);
  elements.drawer.addEventListener("click", (event) => { if (event.target.closest("[data-close-drawer]")) closeDrawer(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !elements.drawer.hidden) closeDrawer(); });
  window.addEventListener("hashchange", () => {
    const hash = window.location.hash.slice(1);
    if (scenes[hash] && hash !== state.activeScene) renderScene(hash);
  });

  const initialScene = scenes[window.location.hash.slice(1)] ? window.location.hash.slice(1) : "vehicle";
  renderScene(initialScene);
  renderHistory();
})();
