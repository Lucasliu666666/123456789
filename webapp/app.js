const presets = {
  "20GP": { length: 589.8, width: 235.2, height: 239.3 },
  "40GP": { length: 1203, width: 235.2, height: 239.3 },
  "40HC": { length: 1203, width: 235.2, height: 269.8 },
  "45HC": { length: 1355, width: 235.2, height: 269.8 },
};

const cargoRows = document.getElementById("cargoRows");
const containerPreset = document.getElementById("containerPreset");
const containerLength = document.getElementById("containerLength");
const containerWidth = document.getElementById("containerWidth");
const containerHeight = document.getElementById("containerHeight");
const containerPayload = document.getElementById("containerPayload");
const resultSummary = document.getElementById("resultSummary");
const planDetails = document.getElementById("planDetails");
const layoutGrid = document.getElementById("layoutGrid");

const addCargoRow = (values = {}) => {
  const row = document.createElement("div");
  row.className = "table-row";
  row.innerHTML = `
    <input type="text" placeholder="例如：纸箱A" value="${values.name ?? ""}" />
    <input type="number" min="1" value="${values.length ?? ""}" />
    <input type="number" min="1" value="${values.width ?? ""}" />
    <input type="number" min="1" value="${values.height ?? ""}" />
    <input type="number" min="0" value="${values.weight ?? ""}" />
    <input type="number" min="1" value="${values.quantity ?? 1}" />
    <select>
      <option value="yes" ${values.rotate !== "no" ? "selected" : ""}>是</option>
      <option value="no" ${values.rotate === "no" ? "selected" : ""}>否</option>
    </select>
    <select>
      <option value="yes" ${values.stack !== "no" ? "selected" : ""}>是</option>
      <option value="no" ${values.stack === "no" ? "selected" : ""}>否</option>
    </select>
    <button class="danger-button">删除</button>
  `;
  row.querySelector(".danger-button").addEventListener("click", () => {
    row.remove();
  });
  cargoRows.appendChild(row);
};

const setPreset = (presetKey) => {
  if (presetKey === "custom") {
    return;
  }
  const preset = presets[presetKey];
  containerLength.value = preset.length;
  containerWidth.value = preset.width;
  containerHeight.value = preset.height;
};

const uniqueOrientations = (dims) => {
  const [l, w, h] = dims;
  const variants = [
    [l, w, h],
    [l, h, w],
    [w, l, h],
    [w, h, l],
    [h, l, w],
    [h, w, l],
  ];
  const seen = new Set();
  return variants.filter((variant) => {
    const key = variant.join("-");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const calcMaxCount = (container, cargo, stackable) => {
  const [cL, cW, cH] = container;
  const [l, w, h] = cargo;
  if (l > cL || w > cW || h > cH) return 0;
  const maxL = Math.floor(cL / l);
  const maxW = Math.floor(cW / w);
  const maxH = stackable ? Math.floor(cH / h) : 1;
  return maxL * maxW * maxH;
};

const calculatePlan = () => {
  const cL = Number(containerLength.value);
  const cW = Number(containerWidth.value);
  const cH = Number(containerHeight.value);
  const payload = Number(containerPayload.value || 0);

  if (!cL || !cW || !cH) {
    resultSummary.innerHTML = "<span class='status warning'>请先填写完整的集装箱尺寸。</span>";
    return;
  }

  const rows = Array.from(cargoRows.children);
  if (!rows.length) {
    resultSummary.innerHTML = "<span class='status warning'>请至少添加一条货物信息。</span>";
    return;
  }

  let totalWeight = 0;
  let totalVolume = 0;
  let summaryStatus = "success";
  let summaryMessage = "装柜可行性评估完成。";
  const planCards = [];

  const containerVolume = cL * cW * cH;
  let topPlan = null;

  rows.forEach((row, index) => {
    const cells = row.querySelectorAll("input, select");
    const [nameInput, lInput, wInput, hInput, weightInput, qtyInput, rotateInput, stackInput] = cells;
    const name = nameInput.value || `货物${index + 1}`;
    const dims = [Number(lInput.value), Number(wInput.value), Number(hInput.value)];
    const weight = Number(weightInput.value || 0);
    const quantity = Number(qtyInput.value || 1);
    const canRotate = rotateInput.value === "yes";
    const canStack = stackInput.value === "yes";

    if (dims.some((val) => !val)) {
      summaryStatus = "warning";
      summaryMessage = "部分货物尺寸未填写完整，请检查。";
      return;
    }

    const orientations = canRotate ? uniqueOrientations(dims) : [dims];
    let best = { count: 0, orientation: dims };
    orientations.forEach((orientation) => {
      const count = calcMaxCount([cL, cW, cH], orientation, canStack);
      if (count > best.count) {
        best = { count, orientation };
      }
    });

    const fits = best.count >= quantity;
    if (!fits) {
      summaryStatus = "warning";
      summaryMessage = "存在货物无法满足数量要求，建议调整规格或拆分装柜。";
    }

    totalWeight += weight * quantity;
    totalVolume += dims[0] * dims[1] * dims[2] * quantity;

    const utilization = ((dims[0] * dims[1] * dims[2] * quantity) / containerVolume) * 100;
    planCards.push(`
      <div class="plan-card">
        <strong>${name}</strong>
        <div>最佳朝向：${best.orientation.join(" × ")} cm</div>
        <div>最大可装：${best.count} 件 / 需求：${quantity} 件</div>
        <div>可堆叠：${canStack ? "是" : "否"}，可旋转：${canRotate ? "是" : "否"}</div>
        <div>体积占用：${utilization.toFixed(1)}%</div>
        <div>判定：${fits ? "可装下" : "无法装下"}</div>
      </div>
    `);

    if (!topPlan || best.count > topPlan.count) {
      topPlan = {
        name,
        orientation: best.orientation,
        count: best.count,
        stackable: canStack,
      };
    }
  });

  const volumeUtilization = (totalVolume / containerVolume) * 100;
  const weightStatus = payload && totalWeight > payload ? "warning" : "success";
  if (weightStatus === "warning") {
    summaryStatus = "warning";
    summaryMessage = "货物总重量已超过集装箱最大载重。";
  }

  resultSummary.innerHTML = `
    <div class="status ${summaryStatus}">
      ${summaryMessage}
    </div>
    <div>空间利用率：${volumeUtilization.toFixed(1)}%</div>
    <div>总重量：${totalWeight.toFixed(1)} kg${payload ? ` / 载重限制：${payload} kg` : ""}</div>
  `;

  if (weightStatus === "warning") {
    resultSummary.innerHTML += `<div class="status warning">请降低装载重量或拆分装柜。</div>`;
  }

  planDetails.innerHTML = planCards.join("");
  renderLayoutGrid(topPlan, [cL, cW]);
};

const renderLayoutGrid = (plan, container) => {
  layoutGrid.innerHTML = "";
  if (!plan) {
    layoutGrid.innerHTML = "<p>暂无装载示意。</p>";
    return;
  }
  const [cL, cW] = container;
  const [l, w] = plan.orientation;
  const columns = Math.max(1, Math.floor(cW / w));
  const rows = Math.max(1, Math.floor(cL / l));
  const cells = Math.min(columns * rows, 200);

  layoutGrid.style.gridTemplateColumns = `repeat(${columns}, minmax(10px, 1fr))`;
  for (let i = 0; i < cells; i += 1) {
    const cell = document.createElement("div");
    cell.className = "layout-cell";
    layoutGrid.appendChild(cell);
  }
};

document.getElementById("addCargoBtn").addEventListener("click", () => addCargoRow());
document.getElementById("calculateBtn").addEventListener("click", calculatePlan);
document.getElementById("resetBtn").addEventListener("click", () => {
  containerPreset.value = "20GP";
  setPreset("20GP");
  containerPayload.value = "";
  cargoRows.innerHTML = "";
  addCargoRow({
    name: "纸箱A",
    length: 60,
    width: 40,
    height: 35,
    weight: 12,
    quantity: 400,
  });
  resultSummary.innerHTML = "";
  planDetails.innerHTML = "";
  layoutGrid.innerHTML = "";
});

containerPreset.addEventListener("change", (event) => setPreset(event.target.value));

addCargoRow({
  name: "纸箱A",
  length: 60,
  width: 40,
  height: 35,
  weight: 12,
  quantity: 400,
});
setPreset("20GP");
