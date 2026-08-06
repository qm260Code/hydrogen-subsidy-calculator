"use strict";

const Engine = require("./calculator");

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

module.exports = { scenes, rewardField };
