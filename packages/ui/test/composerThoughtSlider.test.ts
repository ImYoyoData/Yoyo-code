import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getComposerThoughtDisplay,
  isGlmHighspeedModel,
  type ComposerThoughtLevel,
} from "../src/chat-input-toolbar/composerThoughtDisplay.js";

function levels(value: string) {
  return getComposerThoughtDisplay({
    levels: [
      { value: "off", label: "Off" },
      { value: "low", label: "Low" },
      { value: "medium", label: "Medium" },
      { value: "high", label: "High" },
    ] satisfies ComposerThoughtLevel[],
    value,
  });
}

test("档位进度只在「开启思考」的档位之间计算，关闭档位不占一格", () => {
  // 关闭思考时进度归零，滑杆不填充。
  assert.equal(levels("off").progress, 0);
  // 三档有思考：low=1/3、medium=2/3、high=3/3。
  assert.equal(Math.round(levels("low").progress), 33);
  assert.equal(Math.round(levels("medium").progress), 67);
  assert.equal(levels("high").progress, 100);
});

test("关闭档位的各种别名都按「未开启思考」处理", () => {
  for (const off of ["disabled", "none", "no_think", "off", "OFF"]) {
    assert.equal(levels(off).progress, 0, `${off} 应视为关闭`);
  }
});

test("档位标签取当前条目文案；目录里没有当前值时回退为占位符", () => {
  assert.equal(levels("medium").label, "Medium");
  assert.equal(levels("not-in-catalog").label, "—");
});

test("没有关闭档位的目录按全部档位计算进度", () => {
  const twoTiers = (value: string) =>
    getComposerThoughtDisplay({
      levels: [
        { value: "low", label: "Low" },
        { value: "high", label: "High" },
      ],
      value,
    });
  assert.equal(twoTiers("low").progress, 50);
  assert.equal(twoTiers("high").progress, 100);
});

test("Highspeed 视觉只按 GLM + highspeed/flashx 名称判定", () => {
  assert.equal(isGlmHighspeedModel("GLM-5.3-Flash High"), false);
  assert.equal(isGlmHighspeedModel("GLM-5.3-Highspeed"), true);
  assert.equal(isGlmHighspeedModel("GLM-4.5-FlashX"), true);
  // 其他品牌即使带 highspeed 也不套用这套视觉。
  assert.equal(isGlmHighspeedModel("Other-Highspeed"), false);
});
