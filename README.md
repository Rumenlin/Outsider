![界外 Outsider · 让桌边的想象，落在地图上](docs/outsider-cover.jpg)

<h1 align="center">界外 Outsider · 中文在线跑团平台</h1>

界外是一款由真人主持的网页跑团工具（TRPG / VTT），支持《龙与地下城》（DND 5e）和《克苏鲁的呼唤》（COC 7 版）。主持人可以独自备团、编辑地图和自创剧本，开团后和朋友在浏览器里移动像素棋子、掷骰检定、施放法术。

<p align="center"><a href="#start">启动游戏</a>　·　<a href="#maps">看看地图</a>　·　<a href="TRIAL.md">邀请队友</a>　·　<a href="docs/rule-scope.md">规则范围</a></p>

> 「我绕到车后面。法师，你从那里看得见洞口吗？」

主持人把马车拖到路边，玩家移动棋子，看看巨石挡住了谁的视线。至于洞里有什么、交涉能不能奏效，留给桌边的人决定。

<a id="maps"></a>
## 从一条林道开始

![实机地图，从左到右为三猪小径、克拉格巢穴、萨弗拉斯神殿](docs/encounter-boards.jpg)

| D&D 冒险 | 地图 | 今晚可以从这里开始 |
| --- | ---: | --- |
| 死亡之屋 | 6 | 走进旧宅，从一楼摸索到阁楼，再往地牢深处去。 |
| 凡戴尔的失落矿坑 | 8 | 护送补给车穿过林道，在溪流边寻找进入巢穴的路。 |
| 冰峰之龙 | 8 | 从凡达林接下委托，前往山顶石阵或冰峰堡。 |

这 22 张地图供主持人配合原冒险使用。《死亡之屋》提供六层地图草稿，另两部各选取八个地点重新布置战术场景。具体遭遇、剧情和房间细节请参照原书。

**想跑自己的故事？** 在首页选好世界，创建自定义剧本，或先打开地图编辑器。布置墙体、门和摆件，保存到本地场景库，也可以导出 JSON 与其他主持人分享。

## 玩家说出行动，主持人决定何时掷骰

- **落座**　创建角色，把棋子放上地图。单击选中，再点一次取消。选中后点击地面可查看移动路线。
- **施法**　右键自己的棋子，从角色会的技能中选择，再点目标棋子或地面。法术效果随行动播放。
- **调查**　在右侧描述行动或提出检定。主持人裁定结果，把重要旁白记下来，供队伍回看。

| D&D 5e | COC 7 版 |
| --- | --- |
| 用 d20 进行检定，按先攻顺序行动，在地图上处理移动、攻击和施法。 | 用百分骰进行技能检定，处理奖励骰、惩罚骰和理智变化，近战可选择闪避或反击。 |

<details>
<summary>查看像素棋子与技能效果示例</summary>

![玩家职业与像素棋子](docs/dnd-player-classes.jpg)

![技能与陷阱效果示例](docs/dnd-effects-gallery.jpg)

</details>

<a id="start"></a>
## 启动游戏

安装 [Node.js 22](https://nodejs.org/)。Windows 用户下载并解压项目后，可以双击 **启动游戏.bat**。也可以在终端运行以下命令。

~~~sh
git clone https://github.com/Rumenlin/Outsider.git
cd Outsider
npm ci
npm ci --prefix server
npm start
~~~

打开 [本机首页](http://127.0.0.1:8787/)，选择世界和单机或团队联机模式。第一次体验建议选择 **DND → 单机 → 死亡之屋**，建好角色后试着在不同楼层间移动。真人主持无需配置 AI 密钥。

要和朋友一起玩，请按[联机指南](TRIAL.md)创建房间，游戏期间保持房主服务运行。

## 规则与开发

[规则覆盖范围](docs/rule-scope.md) · [移动与战斗](docs/dnd-combat.md) · [地图美术说明](docs/map-art-direction.md) · [素材与冒险署名](docs/adventure-licenses.md)

运行 `npm test` 执行测试，运行 `npm run check` 检查脚本语法和入口资源。技能效果可通过 `node tools/audit-skill-effects.cjs` 核对[效果分类与来源](docs/skill-effects-audit.json)。

D&D 核心战斗、职业、怪物与法术以 SRD 5.1 为基础。天气、门和技能图鉴采用 SRD 5.2.1。COC 使用第七版规则。未覆盖的判定由主持人裁定。

<details>
<summary>SRD attribution · 规则资料署名</summary>


This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

</details>
