(function (global, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  global.PolicyEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const REWARD_PER_POINT = 80000;
  const YEAR_LABELS = ["第1年度（2026）", "第2年度（2027）", "第3年度（2028）", "第4年度（2029）"];
  const VEHICLE_YEAR_RATES = [1, 0.85, 0.7, 0.6];
  const SUPPLY_YEAR_RATES = [2.5, 2, 1.5, 1];
  const REPLACEMENT_RATIOS = [5, 6, 8, 12];
  const INNOVATION_POWER_RATES = [10, 8.5, 7, 6];

  const TIER_RATES = {
    green_chemicals: [
      [5, 4.5, 4], [4.5, 4, 3.5], [4, 3.5, 3], [3.5, 3, 2.5]
    ],
    chemical_replacement: [
      [4, 3.5, 3], [3.5, 3, 2.5], [3, 2.5, 2], [2.5, 2, 1.5]
    ],
    metallurgy: [
      [2.5, 2, 1.5], [2, 1.5, 1], [1.5, 1, 0.5], [1, 0.5, 0]
    ],
    co_firing: [
      [4, 3.5, 3], [3.5, 3, 2.5], [3, 2.5, 2], [2.5, 2, 1.5]
    ],
    innovation_industry: [
      [4, 3.5, 3], [3.5, 3, 2.5], [3, 2.5, 2], [2.5, 2, 1.5]
    ]
  };

  const INNOVATION_CONFIG = {
    rail: { label: "轨道机车", unit: "辆", cap: 10, minPower: 100, ratioMin: 20 },
    ship: { label: "船舶", unit: "艘", cap: 10, minPower: 100, ratioMin: 20, coldStartExempt: true },
    mine_truck: { label: "矿卡", unit: "辆", cap: 3, minPower: 100, ratioMin: 50 },
    forklift: { label: "叉车", unit: "辆", cap: 0.3, minPower: 10, ratioMin: 30 },
    two_wheeler: { label: "两轮车", unit: "辆", cap: 0.005 },
    aircraft: { label: "航空器", unit: "架", cap: 1, minPower: 5, ratioMin: 80 },
    backup_power: { label: "备用电源", unit: "个项目", cap: 10, efficiencyMin: 50 },
    cogeneration: { label: "热电联供", unit: "个项目", cap: 10, efficiencyMin: 50, totalEfficiencyMin: 75 },
    storage: { label: "氢储能发电", unit: "个项目", cap: 20, efficiencyMin: 50 }
  };

  const VEHICLE_CONFIG = {
    passenger: { label: "乘用车", powerMin: 30, hydrogenLimit: 1.5, group: "passenger" },
    light_truck: { label: "4.5吨及以下货车", powerMin: 50, hydrogenLimit: 3, group: "medium" },
    medium_truck: { label: "4.5—12吨货车", powerMin: 50, hydrogenLimit: 5, group: "medium" },
    small_bus: { label: "10米及以下客车", powerMin: 50, hydrogenLimit: 5, group: "medium" },
    large_bus: { label: "10米以上客车", powerMin: 50, hydrogenLimit: 7, group: "large_bus" },
    heavy_12_25: { label: "12—25吨货车", powerMin: 50, hydrogenLimit: 7, group: "heavy_12_31" },
    heavy_25_31: { label: "25—31吨货车", powerMin: 50, hydrogenLimit: 9, group: "heavy_12_31" },
    heavy_31_plus: { label: "31吨以上货车", powerMin: 50, hydrogenLimit: 10, group: "heavy_31_plus" }
  };

  const n = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const b = (value) => value === true || value === "true" || value === "on" || value === 1 || value === "1";
  const clampYear = (value) => Math.max(1, Math.min(4, Math.trunc(n(value) || 1)));
  const round = (value, digits = 2) => Number(n(value).toFixed(digits));
  const check = (label, passed, detail, severity = "hard") => ({ label, passed: Boolean(passed), detail, severity });
  const warning = (label, passed, detail) => check(label, passed, detail, "warning");

  function applyCap(rawPoints, cityHistory, nationalHistory, cityCap, nationalCap) {
    const cityRemaining = cityCap == null ? Infinity : Math.max(0, cityCap - n(cityHistory));
    const nationalRemaining = nationalCap == null ? Infinity : Math.max(0, nationalCap - n(nationalHistory));
    const finalPoints = Math.max(0, Math.min(n(rawPoints), cityRemaining, nationalRemaining));
    return {
      cityRemaining: Number.isFinite(cityRemaining) ? round(cityRemaining) : null,
      nationalRemaining: Number.isFinite(nationalRemaining) ? round(nationalRemaining) : null,
      deducted: round(Math.max(0, n(rawPoints) - finalPoints)),
      finalPoints: round(finalPoints)
    };
  }

  function tieredPoints(hydrogenTonnes, rates) {
    const units = Math.floor(Math.max(0, n(hydrogenTonnes)) / 100);
    const unitParts = [Math.min(units, 150), Math.min(Math.max(units - 150, 0), 150), Math.max(units - 300, 0)];
    const tonnes = unitParts.map((unitsInTier) => unitsInTier * 100);
    const points = unitParts.map((unitsInTier, index) => round(unitsInTier * rates[index]));
    return { units, unitParts, tonnes, rates: [...rates], points, total: round(points.reduce((sum, value) => sum + value, 0)) };
  }

  function hardChecksPass(checks) {
    return checks.filter((item) => item.severity === "hard").every((item) => item.passed);
  }

  function finalise(scene, year, rawPoints, checks, cap, breakdown, metrics, materials, rewardInputWan) {
    const eligible = hardChecksPass(checks);
    const eligibleRaw = eligible ? round(rawPoints) : 0;
    const applied = applyCap(eligibleRaw, cap.cityHistory, cap.nationalHistory, cap.cityCap, cap.nationalCap);
    const rewardPerPointWan = rewardInputWan !== "" && rewardInputWan != null
      ? Math.max(0, n(rewardInputWan))
      : REWARD_PER_POINT / 10000;
    const rewardPerPoint = Math.round(rewardPerPointWan * 10000);
    return {
      scene,
      year: clampYear(year),
      yearLabel: YEAR_LABELS[clampYear(year) - 1],
      eligible,
      rawPoints: eligibleRaw,
      calculatedBeforeEligibility: round(rawPoints),
      ...applied,
      subsidy: Math.round(applied.finalPoints * rewardPerPoint),
      rewardPerPoint,
      rewardPerPointWan: round(rewardPerPointWan, 4),
      checks,
      breakdown,
      metrics,
      materials
    };
  }

  function vehicleCoefficient(type, power) {
    const config = VEHICLE_CONFIG[type] || VEHICLE_CONFIG.passenger;
    const p = n(power);
    if (config.group === "passenger") return round(p > 60 ? 1.15 : (p - 30) * 0.005 + 1, 4);
    if (config.group === "medium") return round(p > 80 ? 1.15 : (p - 50) * 0.005 + 1, 4);
    if (config.group === "large_bus") return round(p > 110 ? 1.72 : (p - 50) * 0.012 + 1, 4);
    if (config.group === "heavy_12_31") return round(p > 180 ? 2.7 : (p - 50) * 0.013 + 1, 4);
    return round(p > 280 ? 4 : (p - 50) * 0.013 + 1, 4);
  }

  function calculateVehicle(data) {
    const year = clampYear(data.year);
    const type = data.vehicleType || "passenger";
    const cfg = VEHICLE_CONFIG[type] || VEHICLE_CONFIG.passenger;
    const commercial = type !== "passenger";
    const coefficient = vehicleCoefficient(type, data.stackPower);
    const specialMultiplier = ((b(data.coldChain) && n(data.rangeKm) > 600) || type === "heavy_31_plus") ? 1.1 : 1;
    const baseVehiclePoints = n(data.vehicleCount) * coefficient * VEHICLE_YEAR_RATES[year - 1];
    const vehiclePoints = baseVehiclePoints * specialMultiplier;
    const supplyBase = (n(data.totalHydrogen) / 100) * SUPPLY_YEAR_RATES[year - 1];
    const renewableBonus = (n(data.renewableHydrogen) / 100) * 2;
    const highwayBonus = (n(data.highwayHydrogen) / 100) * 1;
    const supplyPoints = supplyBase + renewableBonus + highwayBonus;
    const ratio = n(data.motorPower) > 0 ? n(data.stackPower) / n(data.motorPower) : 0;
    const warrantyPassed = commercial
      ? n(data.warrantyYears) >= 5 && n(data.warrantyKm) >= 200000
      : n(data.warrantyYears) >= 8 && n(data.warrantyKm) >= 120000;
    const checks = [
      check("产品在国内生产、销售和使用", b(data.domestic), "须确认全部相关产品满足国内生产、销售和使用要求"),
      check("纯氢续驶里程", n(data.rangeKm) >= 350, `当前 ${n(data.rangeKm)} km，要求≥350 km`),
      check("燃料电池系统额定功率", n(data.stackPower) >= cfg.powerMin, `当前 ${n(data.stackPower)} kW，要求≥${cfg.powerMin} kW`),
      check("系统功率/驱动电机功率", !commercial || ratio >= 0.5, commercial ? `当前 ${(ratio * 100).toFixed(1)}%，要求≥50%` : "乘用车不适用"),
      check("电堆功率密度", n(data.stackDensity) >= 3.5, `当前 ${n(data.stackDensity)} kW/L，要求≥3.5 kW/L`),
      check("系统功率密度", n(data.systemDensity) >= 400, `当前 ${n(data.systemDensity)} W/kg，要求≥400 W/kg`),
      check("低温冷起动", n(data.coldStartTemp) <= -30, `当前 ${n(data.coldStartTemp)}℃，要求≤-30℃`),
      check("氢气品质符合 GB/T 37244", b(data.hydrogenQuality), "须提供氢气品质证明"),
      check("车辆实际氢耗", n(data.hydrogenConsumption) <= cfg.hydrogenLimit, `当前 ${n(data.hydrogenConsumption)} kg/100km，限值≤${cfg.hydrogenLimit}`),
      check("质保要求", warrantyPassed, commercial ? "要求≥5年且≥20万公里" : "要求≥8年且≥12万公里"),
      check("加氢量构成合理", n(data.renewableHydrogen) <= n(data.totalHydrogen) && n(data.highwayHydrogen) <= n(data.totalHydrogen), "可再生氢、高速站加注量均不得大于总加氢量")
    ];
    return finalise(
      "燃料电池汽车", year, vehiclePoints + supplyPoints, checks,
      { cityHistory: data.cityHistory, nationalHistory: 0, cityCap: 4000, nationalCap: null },
      [
        { label: "标准车系数 Y", value: coefficient, unit: "" },
        { label: "年度系数", value: VEHICLE_YEAR_RATES[year - 1], unit: "分/标准车" },
        { label: "车辆推广基础积分", value: round(baseVehiclePoints), unit: "分" },
        { label: "特殊车辆加成", value: specialMultiplier, unit: "倍" },
        { label: "车辆推广积分", value: round(vehiclePoints), unit: "分" },
        { label: "供氢基础积分", value: round(supplyBase), unit: "分" },
        { label: "可再生氢加分", value: round(renewableBonus), unit: "分" },
        { label: "氢能高速加分", value: round(highwayBonus), unit: "分" }
      ],
      { vehicleLabel: cfg.label, coefficient, specialMultiplier, supplyPoints: round(supplyPoints) },
      ["车辆购销及上牌材料", "燃料电池系统及整车技术参数报告", "车辆运行里程与用氢数据", "加氢站流量记录、合同、发票及供货单", "氢气品质检测报告"],
      data.rewardPerPointWan
    );
  }

  function electrolyserChecks(data) {
    const alkaline = data.electrolyserType === "alkaline";
    const energyLimit = alkaline ? 5 : 4.8;
    const rampMin = alkaline ? 1 : 10;
    return [
      check("水电解系统能耗", n(data.electrolyserEnergy) <= energyLimit, `当前 ${n(data.electrolyserEnergy)} kWh/Nm³，要求≤${energyLimit}`),
      check("电流升降速率", n(data.rampRate) >= rampMin, `当前 ${n(data.rampRate)}%/s，要求≥${rampMin}%/s`)
    ];
  }

  function industrialBaseChecks(data, hydrogenKey) {
    const h = n(data[hydrogenKey]);
    return [
      check("产品在国内生产、销售和使用", b(data.domestic), "须确认全部相关产品满足国内要求"),
      check("企业年度用氢规模", h >= 1000, `当前 ${h.toLocaleString("zh-CN")} 吨，要求≥1,000吨`),
      check("城市群年度用氢规模", n(data.cityHydrogen) >= 5000, `当前 ${n(data.cityHydrogen).toLocaleString("zh-CN")} 吨，要求≥5,000吨`)
    ];
  }

  function industrialCap(data) {
    return { cityHistory: data.cityHistory, nationalHistory: data.nationalHistory, cityCap: 3000, nationalCap: 4500 };
  }

  function commonIndustrialMaterials(productLabel) {
    return ["实时氢气流量数据", "氢气采购合同、发票及供货单", `${productLabel}生产与销售凭证`, "技术参数及第三方检测报告", "项目备案、产能及上下游合作材料"];
  }

  function calculateGreenChemicals(data) {
    const year = clampYear(data.year);
    const product = data.productType || "ammonia";
    const ammonia = product === "ammonia";
    const tier = tieredPoints(data.renewableHydrogen, TIER_RATES.green_chemicals[year - 1]);
    const utilization = n(data.designCapacity) > 0 ? n(data.actualProduction) / n(data.designCapacity) * 100 : 0;
    const checks = [
      ...industrialBaseChecks(data, "renewableHydrogen"),
      ...electrolyserChecks(data),
      check("项目设计产能", n(data.designCapacity) >= (ammonia ? 100000 : 50000), `当前 ${n(data.designCapacity).toLocaleString("zh-CN")} 吨/年，要求≥${ammonia ? "100,000" : "50,000"}吨/年`),
      check("配套可再生能源制氢产能", n(data.hydrogenCapacity) >= (ammonia ? 20000 : 10000), `当前 ${n(data.hydrogenCapacity).toLocaleString("zh-CN")} 吨/年，要求≥${ammonia ? "20,000" : "10,000"}吨/年`),
      check("生产系统动态调节范围", n(data.minLoad) <= (ammonia ? 30 : 60) && n(data.maxLoad) >= 110, `当前 ${n(data.minLoad)}%—${n(data.maxLoad)}%，要求${ammonia ? "30%—110%" : "60%—110%"}`),
      check("供销合作协议", b(data.supplyAgreement), "须具备供销合作协议"),
      warning("实际产量达到设计产能60%", utilization >= 60, `当前产能利用率 ${round(utilization)}%`),
      warning("终端氢价目标", n(data.hydrogenPrice) <= 25, `当前 ${n(data.hydrogenPrice)} 元/kg，目标≤25元/kg`),
      warning("实际销售量与产量对应", n(data.actualSales) <= n(data.actualProduction), "销售量不应高于实际产量")
    ];
    return finalise(
      ammonia ? "绿色氨" : "绿色甲醇", year, tier.total, checks, industrialCap(data),
      tierBreakdown(tier), { units: tier.units, utilization: round(utilization) }, commonIndustrialMaterials(ammonia ? "绿氨" : "绿色甲醇"),
      data.rewardPerPointWan
    );
  }

  function calculateChemicalReplacement(data) {
    const year = clampYear(data.year);
    const renewable = n(data.renewableHydrogen);
    const total = n(data.totalHydrogen);
    const ratio = total > 0 ? renewable / total * 100 : 0;
    const requiredRatio = REPLACEMENT_RATIOS[year - 1];
    const tier = tieredPoints(renewable, TIER_RATES.chemical_replacement[year - 1]);
    const checks = [
      ...industrialBaseChecks(data, "renewableHydrogen"),
      check("可再生氢不高于项目总用氢", renewable <= total && total > 0, `可再生氢 ${renewable} 吨；项目总用氢 ${total} 吨`),
      check("年度最低替代比例", ratio >= requiredRatio, `当前 ${round(ratio)}%，要求≥${requiredRatio}%`),
      ...electrolyserChecks(data),
      check("已建成投产氢基化工项目", b(data.completedProject), "至少1个项目须已建成投产"),
      check("配套制氢产能", n(data.hydrogenCapacity) >= 10000, `当前 ${n(data.hydrogenCapacity).toLocaleString("zh-CN")} 吨/年，要求≥10,000吨/年`),
      check("稳定原材料和产品销售渠道", b(data.stableChannels), "须确认渠道稳定"),
      warning("终端氢价目标", n(data.hydrogenPrice) <= 25, `当前 ${n(data.hydrogenPrice)} 元/kg，目标≤25元/kg`)
    ];
    return finalise(
      "氢基化工原料替代", year, tier.total, checks, industrialCap(data),
      tierBreakdown(tier), { units: tier.units, replacementRatio: round(ratio), requiredRatio }, commonIndustrialMaterials("绿色化工产品"),
      data.rewardPerPointWan
    );
  }

  function calculateMetallurgy(data) {
    const year = clampYear(data.year);
    const total = n(data.cleanHydrogen);
    const renewable = n(data.renewableHydrogen);
    const tier = tieredPoints(total, TIER_RATES.metallurgy[year - 1]);
    const renewableUnits = Math.floor(Math.max(0, renewable) / 100);
    const renewableBonus = round(renewableUnits * 1.5);
    const utilization = n(data.designCapacity) > 0 ? n(data.actualProduction) / n(data.designCapacity) * 100 : 0;
    const metallizationMin = data.oreType === "vanadium_titanium" ? 90 : 92;
    const checks = [
      ...industrialBaseChecks(data, "cleanHydrogen"),
      check("清洁低碳氢已获认定", b(data.recognizedHydrogen), "须由用户确认主管部门认定状态"),
      check("可再生氢不高于清洁低碳氢总量", renewable <= total, `可再生氢 ${renewable} 吨；总量 ${total} 吨`),
      check("入炉还原气氢含量", n(data.hydrogenContent) >= 50, `当前 ${n(data.hydrogenContent)}%，要求≥50%`),
      check("直接还原铁金属化率", n(data.metallizationRate) >= metallizationMin, `当前 ${n(data.metallizationRate)}%，要求≥${metallizationMin}%`),
      check("氢冶金项目产能", n(data.designCapacity) >= 300000, `当前 ${n(data.designCapacity).toLocaleString("zh-CN")} 吨/年，要求≥300,000吨/年`),
      check("清洁低碳氢产能", n(data.hydrogenCapacity) >= 10000, `当前 ${n(data.hydrogenCapacity).toLocaleString("zh-CN")} 吨/年，要求≥10,000吨/年`),
      check("项目建设状态", b(data.projectReady), "至少1个项目须已建成或在建"),
      check("上下游合作协议", b(data.supplyAgreement), "须具备上下游合作协议"),
      warning("实际产量达到设计产能70%", utilization >= 70, `当前产能利用率 ${round(utilization)}%`),
      warning("可再生能源氢价格目标", n(data.renewablePrice) <= 25, `当前 ${n(data.renewablePrice)} 元/kg，目标≤25元/kg`),
      warning("工业副产氢价格目标", n(data.byproductPrice) <= 15, `当前 ${n(data.byproductPrice)} 元/kg，目标≤15元/kg`)
    ];
    const breakdown = [...tierBreakdown(tier), { label: "可再生氢额外积分", value: renewableBonus, unit: "分" }];
    return finalise(
      "氢冶金", year, tier.total + renewableBonus, checks, industrialCap(data), breakdown,
      { units: tier.units, renewableUnits, renewableBonus, utilization: round(utilization) }, commonIndustrialMaterials("直接还原铁及相关产品"),
      data.rewardPerPointWan
    );
  }

  function calculateCoFiring(data) {
    const year = clampYear(data.year);
    const industrial = (data.projectType || "industrial") === "industrial";
    const tier = tieredPoints(data.renewableHydrogen, TIER_RATES.co_firing[year - 1]);
    const checks = [
      ...industrialBaseChecks(data, "renewableHydrogen"),
      check(industrial ? "工业掺氢比例" : "城镇燃气用户数", industrial ? n(data.blendRatio) >= 5 : n(data.userCount) >= 50000, industrial ? `当前 ${n(data.blendRatio)}%，要求≥5%` : `当前 ${n(data.userCount).toLocaleString("zh-CN")} 户，要求≥50,000户`),
      check("场景专项规模", industrial ? n(data.renewableHydrogen) >= 2000 : true, industrial ? `工业燃烧年度用氢 ${n(data.renewableHydrogen).toLocaleString("zh-CN")} 吨，要求≥2,000吨` : "城镇燃气场景不适用"),
      check("掺氢项目建设状态", b(data.projectReady), "至少1个项目须已建成或在建"),
      check("输氢管道建设状态", b(data.pipelineReady), "至少1条输氢管道须已建成或在建"),
      check("可再生能源制氢资源", b(data.renewableResources), "须确认具备丰富资源"),
      warning("终端氢价目标", n(data.hydrogenPrice) <= 25, `当前 ${n(data.hydrogenPrice)} 元/kg，目标≤25元/kg`),
      warning("销售数据已对应核验", b(data.salesMatched), "用氢量应与发电量、燃气销量或供热量相对应")
    ];
    return finalise(
      industrial ? "工业掺氢燃烧" : "城镇燃气掺氢", year, tier.total, checks, industrialCap(data),
      tierBreakdown(tier), { units: tier.units, projectType: industrial ? "工业燃烧" : "城镇燃气" }, commonIndustrialMaterials(industrial ? "电力/热力产品" : "城镇燃气"),
      data.rewardPerPointWan
    );
  }

  function calculateInnovationPower(data) {
    const year = clampYear(data.year);
    const type = data.innovationType || "rail";
    const cfg = INNOVATION_CONFIG[type] || INNOVATION_CONFIG.rail;
    const fuelCell = (data.powerSystemType || "fuel_cell") === "fuel_cell";
    const quantity = Math.max(0, Math.trunc(n(data.quantity)));
    const powerMw = Math.max(0, n(data.systemPower)) / 1000;
    const yearRate = INNOVATION_POWER_RATES[year - 1];
    const pointsBeforeUnitCap = powerMw * yearRate;
    const pointsPerUnit = Math.min(pointsBeforeUnitCap, cfg.cap);
    const rawPoints = quantity * pointsPerUnit;
    const ratio = n(data.drivePower) > 0 ? n(data.systemPower) / n(data.drivePower) * 100 : 0;
    const checks = [
      check("产品在国内生产、销售和使用", b(data.domestic), "须确认全部相关产品满足国内要求"),
      check("项目建设运营经验", b(data.powerProjectReady), "须具有1个及以上已建成或在建的相关项目"),
      check("清洁低碳氢资源保障能力", b(data.powerHydrogenResources), "须确认具备较强的清洁低碳氢资源保障能力"),
      check("推广数量/项目数量", quantity > 0, `当前 ${quantity} ${cfg.unit}，要求大于0`),
      check("动力系统额定功率", n(data.systemPower) > 0, `当前 ${n(data.systemPower)} kW，要求大于0`)
    ];

    if (fuelCell) {
      checks.push(
        check("燃料电池系统低温冷起动", cfg.coldStartExempt || n(data.coldStartTemp) <= -30, cfg.coldStartExempt ? "船舶场景不适用" : `当前 ${n(data.coldStartTemp)}℃，要求≤-30℃`),
        check("2,000h耐久性功率衰减", data.degradation !== "" && data.degradation != null && n(data.degradation) <= 12, `当前 ${n(data.degradation)}%，要求≤12%`)
      );
      if (cfg.minPower) checks.push(check("燃料电池系统最低额定功率", n(data.systemPower) >= cfg.minPower, `当前 ${n(data.systemPower)} kW，要求≥${cfg.minPower} kW`));
      if (cfg.ratioMin) checks.push(check("系统额定功率/总驱动额定功率", ratio >= cfg.ratioMin, `当前 ${round(ratio)}%，要求≥${cfg.ratioMin}%`));
      if (cfg.efficiencyMin) checks.push(check("额定功率下发电效率", n(data.generationEfficiency) >= cfg.efficiencyMin, `当前 ${n(data.generationEfficiency)}%，要求≥${cfg.efficiencyMin}%`));
      if (cfg.totalEfficiencyMin) checks.push(check("热电联供系统综合效率", n(data.totalEfficiency) >= cfg.totalEfficiencyMin, `当前 ${n(data.totalEfficiency)}%，要求≥${cfg.totalEfficiencyMin}%`));
    } else {
      checks.push(check("适用技术要求", b(data.otherTechCompliant), "氢内燃机、氢涡轮等系统须由申报方确认满足适用技术要求"));
    }

    return finalise(
      `创新应用—${cfg.label}`, year, rawPoints, checks,
      { cityHistory: 0, nationalHistory: 0, cityCap: null, nationalCap: null },
      [
        { label: "年度功率积分标准", value: yearRate, unit: "分/MW" },
        { label: "单件/单项目额定功率", value: round(powerMw, 4), unit: "MW" },
        { label: "单件/单项目封顶前积分", value: round(pointsBeforeUnitCap, 4), unit: "分" },
        { label: `政策单件/单项目上限（${cfg.label}）`, value: cfg.cap, unit: "分" },
        { label: "单件/单项目计入积分", value: round(pointsPerUnit, 4), unit: "分" },
        { label: "推广数量/项目数量", value: quantity, unit: cfg.unit }
      ],
      { innovationMode: "power", type, quantity, pointsPerUnit: round(pointsPerUnit, 4), unitCap: cfg.cap },
      ["装备或项目购销、验收及投运材料", "动力系统额定功率与技术参数报告", "推广数量或项目数量证明", "氢气供应及使用记录", "国内生产、销售和使用证明"],
      data.rewardPerPointWan
    );
  }

  function calculateInnovationIndustry(data) {
    const year = clampYear(data.year);
    const industry = data.industryType || "electronics";
    const electronics = industry === "electronics";
    const tier = tieredPoints(data.renewableHydrogen, TIER_RATES.innovation_industry[year - 1]);
    const purityMin = electronics ? 99.9999 : 99.999;
    const checks = [
      ...industrialBaseChecks(data, "renewableHydrogen"),
      check("项目建设运营经验", b(data.industryProjectReady), "须具有1个及以上已建成或在建的相关项目"),
      check("清洁低碳氢资源保障能力", b(data.industryHydrogenResources), "须确认具备较强的清洁低碳氢资源保障能力"),
      check("氢源为可再生能源制氢", b(data.renewableSource), "电子、制药等场景氢源原则上应为可再生能源制氢"),
      check(`${electronics ? "电子" : "制药"}行业用氢纯度`, n(data.hydrogenPurity) >= purityMin, `当前 ${n(data.hydrogenPurity)}%，要求≥${purityMin}%`),
      warning("氢气提纯前供给价格目标", n(data.hydrogenPrice) <= 25, `当前 ${n(data.hydrogenPrice)} 元/kg，目标≤25元/kg`),
      warning("用氢量与终端产品销售对应", b(data.salesMatched), "须准备终端产品实际销售情况对应材料")
    ];
    return finalise(
      `创新应用—${electronics ? "电子" : "制药"}`, year, tier.total, checks,
      { cityHistory: data.cityHistory, nationalHistory: data.nationalHistory, cityCap: 1000, nationalCap: 1500 },
      tierBreakdown(tier),
      { innovationMode: "hydrogen", units: tier.units, industryType: industry, purityMin },
      ["可再生能源制氢应用实时流量数据", "氢气采购合同、发票及供货单", "氢气来源与纯度检测报告", "终端产品实际销售证明", "相关项目建设运营与氢源保障材料"],
      data.rewardPerPointWan
    );
  }

  function calculateInnovation(data) {
    return (data.innovationMode || "power") === "hydrogen"
      ? calculateInnovationIndustry(data)
      : calculateInnovationPower(data);
  }

  function tierBreakdown(tier) {
    const labels = ["1.5万吨及以下部分", "1.5—3万吨部分", "3万吨以上部分"];
    return labels.map((label, index) => ({
      label,
      value: tier.points[index],
      unit: "分",
      detail: `${tier.tonnes[index].toLocaleString("zh-CN")} 吨 × ${tier.rates[index]}分/百吨`
    }));
  }

  function calculate(scene, data) {
    const calculators = {
      vehicle: calculateVehicle,
      green_chemicals: calculateGreenChemicals,
      chemical_replacement: calculateChemicalReplacement,
      metallurgy: calculateMetallurgy,
      co_firing: calculateCoFiring,
      innovation: calculateInnovation
    };
    if (!calculators[scene]) throw new Error("未知应用场景");
    return calculators[scene](data || {});
  }

  return {
    REWARD_PER_POINT,
    YEAR_LABELS,
    TIER_RATES,
    VEHICLE_CONFIG,
    INNOVATION_CONFIG,
    INNOVATION_POWER_RATES,
    calculate,
    calculateVehicle,
    calculateGreenChemicals,
    calculateChemicalReplacement,
    calculateMetallurgy,
    calculateCoFiring,
    calculateInnovation,
    calculateInnovationPower,
    calculateInnovationIndustry,
    tieredPoints,
    applyCap,
    vehicleCoefficient
  };
});
