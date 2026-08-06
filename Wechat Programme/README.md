# 氢能积分与补贴计算器｜微信小程序版

这是网页计算器的原生微信小程序版本。六类场景、政策校验、积分上限、补贴估算、示例数据和最近 20 条计算记录均已迁移。

## 已实现功能

- 燃料电池汽车、绿色氨醇、氢基化工原料替代、氢冶金、掺氢燃烧、创新应用场景；
- 根据场景动态显示字段和核算路径；
- 积分、补贴金额、政策条件、上限扣减和证明材料展示；
- 每积分补贴金额可编辑，默认 8 万元/积分；
- 示例数据、表单重置和最近 20 条本地记录；
- 微信好友/朋友圈分享入口；
- 中性蓝白移动端界面和 `Developed By Tommo` 署名。

所有计算都在小程序本地完成，参数和历史记录通过微信本地存储保存，不需要服务器、数据库或合法域名配置。

## 在微信开发者工具中打开

1. 安装并登录[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)。
2. 选择“导入项目”。
3. 项目目录选择本文件夹 `Wechat Programme`。
4. 已注册小程序时填写自己的 AppID；仅本地体验时可先使用测试号或开发者工具提供的体验模式。
5. 导入后执行“编译”，检查六类场景、示例数据、记录清除及分享菜单。

当前 `project.config.json` 已配置项目 AppID。微信开发者工具通常会把个人设置写入被忽略的 `project.private.config.json`。

## 运行计算引擎测试

在仓库根目录执行：

```powershell
node "Wechat Programme/tests.js"
node "Wechat Programme/page-tests.js"
```

测试使用与网页版相同的政策回归用例。`utils/calculator.js` 是完整计算引擎，`utils/scenes.js` 是六类场景及动态表单配置。

## 正式发布

要让其他人通过微信直接使用，还需要完成微信平台流程：

1. 在[微信公众平台](https://mp.weixin.qq.com/)注册小程序并取得 AppID；
2. 将 AppID 配置到开发者工具，完成真机预览和不同机型测试；
3. 在开发者工具中上传代码版本；
4. 到微信公众平台填写名称、图标、服务类目、隐私说明等资料；
5. 提交微信审核，通过后发布。

本项目不请求用户身份、手机号、位置或网络数据。若未来增加云端同步、登录或多人协作，需要另行配置隐私说明、服务器域名和后端服务。

## 目录结构

```text
Wechat Programme/
├─ app.js / app.json / app.wxss
├─ project.config.json
├─ pages/index/            主页面、交互和样式
├─ utils/calculator.js     政策计算引擎
├─ utils/scenes.js         场景与表单配置
└─ tests.js                计算逻辑回归测试
```
